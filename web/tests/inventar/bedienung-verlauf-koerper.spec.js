// Bedienungsprüfung (docs/pruefkatalog.md, Abschnitt I), Bereiche Verlauf und Körper: Aufgaben V1–V8, K1–K5 und
// Pflichtfälle M1/M2 als kürzeste Wege mit Tippzählung. Kein Test im engeren Sinn: schreibt Bilder, Texte und
// je Projekt `wege.json` nach build-stats/bedienung/verlauf-koerper/<projekt>/.
// Start: npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-verlauf-koerper.spec.js --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';

const OUT = 'build-stats/bedienung/verlauf-koerper';
const NOW = '2026-12-14T08:00:00Z'; // Montag
const dirOf = () => { const d = `${OUT}/${test.info().project.name}`; mkdirSync(d, { recursive: true }); return d; };

async function snap(page, name, { full = false } = {}) {
	const dir = dirOf();
	await page.waitForTimeout(350);
	await page.screenshot({ path: `${dir}/${name}.png`, fullPage: full });
	const text = await page.evaluate(() => document.body.innerText).catch(() => '');
	const aria = await page.evaluate(() => [...document.querySelectorAll('[aria-label]')].map((e) => `${e.tagName.toLowerCase()}: ${e.getAttribute('aria-label')}`).join('\n')).catch(() => '');
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n\n--- aria-label ---\n${aria}\n`);
	return text;
}

/** Ein Weg: zählt Tipps (Klick bzw. Feld + Eingabe = 1), Bildschirme/Sheets und ob vor einem Tipp gescrollt werden musste. */
class Way {
	constructor(page, id, task) { Object.assign(this, { page, id, task, taps: 0, screens: 1, scrolls: 0, steps: [], notes: [] }); }
	async need(loc) {
		const box = await loc.boundingBox({ timeout: 3000 }).catch(() => null);
		const vp = this.page.viewportSize();
		const inBar = await loc.evaluate((e) => !!e.closest('nav.tabbar, [role=dialog]')).catch(() => false);
		const tb = this.page.locator('nav.tabbar');
		const bar = inBar || !(await tb.count()) ? null : await tb.first().boundingBox({ timeout: 1000 }).catch(() => null);
		const bottom = bar && bar.y > vp.height / 2 ? bar.y : vp.height;
		const hidden = !box || box.y < 0 || box.y + box.height > bottom;
		if (hidden) { this.scrolls++; await loc.scrollIntoViewIfNeeded().catch(() => {}); }
		return hidden;
	}
	async tap(loc, what, { screen = false, fill = null, select = null } = {}) {
		loc = loc.first();
		await loc.waitFor({ state: 'attached', timeout: 6000 });
		const scrolled = await this.need(loc);
		const box = await loc.boundingBox({ timeout: 3000 }).catch(() => null);
		if (fill != null) await loc.fill(fill, { timeout: 4000 }).catch(() => loc.evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, fill));
		else if (select != null) await loc.selectOption(select);
		else await loc.click({ timeout: 4000 }).catch(() => loc.click({ force: true, timeout: 4000 })).catch(() => loc.dispatchEvent('click'));
		this.taps++;
		if (screen) this.screens++;
		this.steps.push(`${this.taps}. ${what}${scrolled ? ' (nach Scrollen)' : ''}${box ? ` [${Math.round(box.width)}×${Math.round(box.height)} @y${Math.round(box.y)}]` : ''}${screen ? ' → neuer Bildschirm/Sheet' : ''}`);
		await this.page.waitForTimeout(250);
	}
	note(t) { this.notes.push(t); }
	save() {
		const file = `${dirOf()}/wege.json`;
		const all = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
		all[this.id] = { task: this.task, taps: this.taps, screens: this.screens, scrolls: this.scrolls, steps: this.steps, notes: this.notes };
		writeFileSync(file, JSON.stringify(all, null, 1));
	}
}

const day = (iso) => iso;
// Bestand: 4 Wochen je 2× Kraft mit Kurzhantel-Bankdrücken (kh_bank), Langhantel-Bankdrücken (lh_bank), Klimmzug mit
// Gegengewicht (falls im Katalog) und Cardio mit Watt und Ø Puls je Teil; dazu eine Ausdauer-Einheit.
function preset() {
	const p = presetRoutines();
	const list = [];
	const dates = ['2026-11-16', '2026-11-19', '2026-11-23', '2026-11-26', '2026-11-30', '2026-12-03', '2026-12-07', '2026-12-10'];
	dates.forEach((d, i) => {
		list.push({ started: day(`${d}T16:00:00Z`), kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 60, shoulder: i % 3, rpe: 7, sets: [
			{ key: 'kh_bank', kg: 16 + i, reps: 10 }, { key: 'kh_bank', kg: 16 + i, reps: 9 },
			{ key: 'lh_bank', kg: 50 + i * 2.5, reps: 8 }, { key: 'lh_bank', kg: 50 + i * 2.5, reps: 8 },
			{ key: 'bp', kg: 80 + i * 5, reps: 12, type: i === 0 ? 'warmup' : '' }, { key: 'bp', kg: 90 + i * 5, reps: 12 }
		], cardio: [
			{ phase: 'aufwaermen', role: 'warm', device: 'rad', minutes: 8, watts: 90 + i * 5, avg_hr: 112 + i },
			{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 20, level: 6, avg_hr: 132 - i }
		] });
	});
	list.push({ started: '2026-12-12T08:00:00Z', kind: 'ausdauer', title: 'Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'laufband', minutes: 35, speed_kmh: 6.5, incline_pct: 4, avg_hr: 128 }] });
	return { ...p, ...presetSessions(list), activities: [{ id: 'act1', user: 'u1', client_id: 'ca1', started: '2026-12-13T09:00:00Z', duration_min: 90, type: 'wandern', intensity: 'mittel', km: 8, note: '' }] };
}
async function setup(page, { clock = NOW, body = true } = {}) {
	if (!process.env.NOCLOCK) await page.clock.install({ time: new Date(clock) });
	const db = await mockApi(page, { preset: preset() });
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88, height_cm: 182, ...(body ? { goal_kg: 82 } : {}) };
	if (body) {
		db.user.body_log = Array.from({ length: 20 }, (_, i) => { const d = new Date('2026-11-23T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return { date: d.toISOString().slice(0, 10), kg: Math.round((89 - 0.1 * i) * 10) / 10 }; });
		db.user.body_more = { goal: { kg: 82, start: 89, from: '2026-11-23', seen: [] } };
	}
	await login(page);
	return db;
}
const tabbar = (page, href) => page.locator(`nav a[href="${href}"]`);

test.describe.configure({ mode: 'parallel' });

test('V1 Überblick verstehen, V7 Serie pausieren', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'V1', 'Woche/Überblick verstehen');
	await w.tap(tabbar(page, '/verlauf'), 'Tab Verlauf', { screen: true });
	await page.getByTestId('week-sentence').waitFor({ timeout: 8000 }).catch(() => {});
	const t = await snap(page, 'v1-ueberblick');
	await snap(page, 'v1-ueberblick-ganz', { full: true });
	const cards = await page.locator('main .card:visible, main section.series:visible').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().top < innerHeight).length);
	w.note(`Karten im ersten Blick: ${cards}`);
	w.note(`WHO-Zeile: ${/WHO-Richtwert[^\n]*/.exec(t)?.[0] || '–'}`);
	w.save();

	const s = new Way(page, 'V7a', 'Serie pausieren');
	s.taps = 1; s.steps.push('1. Tab Verlauf (wie V1)');
	const row = page.getByTestId('streak-row');
	if (await row.count()) {
		await s.tap(row, 'Zeile Serie', { screen: true });
		await snap(page, 'v7-sheet-serie');
		const btn = page.getByRole('dialog').getByRole('button').filter({ hasText: /pausieren/i });
		if (await btn.count()) { await s.tap(btn, (await btn.first().innerText()).trim()); await snap(page, 'v7-serie-pausiert'); }
		else s.note('kein Knopf „…pausieren“ im Sheet gefunden');
	} else s.note('Zeile Serie fehlt (Serie < 1)');
	s.save();
});

test('V7b Jahresrückblick (16.12.)', async ({ page }) => {
	await setup(page, { clock: '2026-12-16T18:00:00Z' });
	const w = new Way(page, 'V7b', 'Monats-/Jahresrückblick öffnen');
	await w.tap(tabbar(page, '/verlauf'), 'Tab Verlauf', { screen: true });
	await page.waitForTimeout(800);
	const miles = page.getByTestId('miles-row');
	if (await miles.count()) {
		await w.tap(miles, 'Meilensteine', { screen: true });
		await snap(page, 'v7b-meilensteine');
		const year = page.getByTestId('year-row');
		if (await year.count()) { await w.tap(year, 'Dein Jahr', { screen: true }); await snap(page, 'v7b-jahr'); }
		else w.note('Zeile „Dein Jahr“ nicht da (unter 10 Einheiten im Jahr oder Datum)');
	} else w.note('Meilensteine-Zeile fehlt');
	const month = page.getByTestId('month-row');
	w.note(`Monatsaufgabe-Zeile: ${await month.count()}`);
	w.save();
});

test('V2 Übung ansehen, M2 Bezug des Gewichts', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'V2', 'Fortschritt einer Übung (Kurzhantel-Bankdrücken)');
	await w.tap(tabbar(page, '/verlauf'), 'Tab Verlauf', { screen: true });
	await w.tap(page.getByRole('tab', { name: 'Übungen' }), 'Segment Übungen');
	const sel = page.locator('main select').first();
	await w.tap(sel, 'Übung wählen (natives Auswahlfeld)', { select: 'kh_bank' });
	let t = await snap(page, 'v2-uebung-kh-bank');
	await snap(page, 'v2-uebung-kh-bank-ganz', { full: true });
	w.note(`Bezug genannt (je Hand/einer Hantel/gesamt): ${/je Hand|einer Hantel|Gesamt|je Seite/i.test(t)}`);
	const vol = page.getByRole('radio', { name: 'Volumen' }).or(page.getByRole('button', { name: 'Volumen' }));
	if (await vol.count()) { await w.tap(vol, 'Kennzahl Volumen'); t = await snap(page, 'v2-uebung-kh-bank-volumen'); w.note(`Volumen-Zuletzt: ${/Zuletzt\s*\n?\s*([^\n]+)/.exec(t)?.[1]}`); }
	await sel.selectOption('lh_bank');
	t = await snap(page, 'v2-uebung-lh-bank');
	w.note(`Langhantel Bezug genannt: ${/inkl\. Stange|Gesamt/i.test(t)}`);
	await sel.selectOption('bp');
	await snap(page, 'v2-uebung-beinpresse', { full: true });
	w.save();
});

test('V3 Ausdauer je Gerät, V4 Schulter', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'V3', 'Ausdauer-Werte je Gerät (Rad)');
	await w.tap(tabbar(page, '/verlauf'), 'Tab Verlauf', { screen: true });
	await w.tap(page.getByRole('tab', { name: 'Ausdauer' }), 'Segment Ausdauer');
	await snap(page, 'v3-ausdauer');
	const chip = page.locator('main [role=radiogroup][aria-label=Gerät] [role=radio]').filter({ hasText: /Rad/ });
	if (await chip.count()) await w.tap(chip, 'Gerät Rad');
	const t = await snap(page, 'v3-ausdauer-rad', { full: true });
	w.note(`Puls-Trend: ${/Puls[^\n]{0,80}/.exec(t)?.[0] || '–'}`);
	w.save();
	const s = new Way(page, 'V4', 'Schulter-Verlauf');
	s.taps = 1; s.steps.push('1. Tab Verlauf');
	await s.tap(page.getByRole('tab', { name: 'Schulter' }), 'Segment Schulter');
	await snap(page, 'v4-schulter', { full: true });
	s.save();
});

test('V5 Einheit öffnen, Satz korrigieren, M1 Puls je Teil, löschen', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'V5a', 'Einheit öffnen und Satz korrigieren');
	await w.tap(tabbar(page, '/verlauf'), 'Tab Verlauf', { screen: true });
	await w.tap(page.getByRole('tab', { name: 'Einheiten' }), 'Segment Einheiten');
	await page.locator('a[href*="bearbeiten?id=ps7"]').first().waitFor();
	await snap(page, 'v5-liste');
	await w.tap(page.locator('a[href*="bearbeiten?id=ps7"]'), 'jüngste Krafteinheit', { screen: true });
	await page.getByTestId('session-view').waitFor();
	let t = await snap(page, 'v5-leseansicht');
	await snap(page, 'v5-leseansicht-ganz', { full: true });
	w.note(`Leseansicht zeigt Ø Puls je Cardio-Teil: ${/Ø\s*Puls|\/min|1[0-4]\d/.test(t.split('Ausdauer').slice(-1)[0] || '')}`);
	w.note(`Leseansicht zeigt Watt/Stufe: ${/W\b|Watt|Stufe/.test(t)}`);
	w.note(`Leseansicht kennzeichnet Aufwärmsatz/Reserve: ${/Aufw|Reserve/.test(t)}`);
	await w.tap(page.getByRole('button', { name: 'Bearbeiten' }), 'Bearbeiten (Hauptaktion)');
	await snap(page, 'v5-bearbeiten', { full: true });
	const kg = page.getByLabel(/^Gewicht Bankdrücken \(Kurzhantel\) Satz 1/);
	await w.tap(kg, 'Gewicht Satz 1 ändern', { fill: '26' });
	t = await snap(page, 'v5-bearbeiten-kg');
	w.note(`Feld Kurzhantel sagt Bezug: ${/je Hand|einer Hantel/.test(t)}`);
	await w.tap(page.getByRole('button', { name: 'Änderungen speichern' }), 'Änderungen speichern', { screen: true });
	await page.waitForURL(/verlauf/).catch(() => {});
	await snap(page, 'v5-gespeichert');
	w.save();

	// M1: Puls eines Cardio-Teils nachträglich ändern
	const m = new Way(page, 'M1-V5', 'Ø Puls eines Cardio-Teils in einer gespeicherten Einheit eintragen');
	m.taps = 2; m.steps.push('1. Tab Verlauf', '2. Segment Einheiten');
	await m.tap(page.locator('a[href*="bearbeiten?id=ps7"]'), 'Einheit öffnen', { screen: true });
	await m.tap(page.getByRole('button', { name: 'Bearbeiten' }), 'Bearbeiten');
	const hr = page.getByLabel(/^Ø Puls Ausdauer-Teil 1/);
	if (!(await hr.isVisible().catch(() => false))) await m.tap(page.locator('main .cdet summary, main .cdet button').first(), 'Aufklappen „Intensität und Puls“');
	if (await hr.count()) await m.tap(hr, 'Ø Puls Ausdauer-Teil 1', { fill: '121' });
	else m.note('Feld „Ø Puls Ausdauer-Teil 1“ nicht gefunden');
	await snap(page, 'm1-bearbeiten-puls');
	await m.tap(page.getByRole('button', { name: 'Änderungen speichern' }), 'Speichern', { screen: true });
	m.save();

	const d = new Way(page, 'V5b', 'Einheit löschen');
	d.taps = 2; d.steps.push('1. Tab Verlauf', '2. Segment Einheiten');
	await page.waitForURL(/verlauf/).catch(() => {});
	await d.tap(page.locator('a[href*="bearbeiten?id=ps7"]'), 'Einheit öffnen', { screen: true });
	const delVisibleInView = await page.getByRole('button', { name: 'Einheit löschen' }).count();
	d.note(`„Einheit löschen“ in der Leseansicht vorhanden: ${delVisibleInView > 0}`);
	if (!delVisibleInView) await d.tap(page.getByRole('button', { name: 'Bearbeiten' }), 'Bearbeiten (Umweg, um löschen zu können)');
	await d.tap(page.getByRole('button', { name: 'Einheit löschen' }), 'Einheit löschen', { screen: true });
	await snap(page, 'v5-loeschen-rueckfrage');
	await d.tap(page.getByRole('button', { name: 'Ja, löschen' }), 'Ja, löschen', { screen: true });
	await page.waitForURL(/verlauf/).catch(() => {});
	const tt = await snap(page, 'v5-geloescht');
	d.note(`Rückgängig nach dem Löschen: ${/Rückgängig/.test(tt)}`);
	d.save();
});

test('V6 Einheit nachtragen, M1/M2 im Nachtragen', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'V6', 'Einheit nachtragen (gestrige Routine, Werte wie zuletzt)');
	await w.tap(tabbar(page, '/verlauf'), 'Tab Verlauf', { screen: true });
	await w.tap(page.getByRole('link', { name: 'Nachtragen: Einheit' }), 'Nachtragen', { screen: true });
	let t;
	await snap(page, 'v6-schritt1', { full: true });
	w.note(`Vorbelegt Routine: ${await page.locator('main select').first().evaluate((s) => s.selectedOptions[0]?.text).catch(() => '?')}`);
	w.note(`Vorbelegt Start: ${await page.locator('input[type=datetime-local]').inputValue().catch(() => '?')}`);
	await w.tap(page.locator('input[type=datetime-local]'), 'Datum und Startzeit (gestern 17:00)', { fill: '2026-12-13T17:00' });
	await w.tap(page.getByRole('button', { name: 'Weiter' }), 'Weiter', { screen: true });
	t = await snap(page, 'v6-schritt2');
	await snap(page, 'v6-schritt2-ganz', { full: true });
	w.note(`Kurzzeilen: ${(t.match(/\d+ × [\d,]+ kg × \d+|Noch keine Werte/g) || []).slice(0, 6).join(' | ')}`);
	w.note(`Schulter vorbelegt/Feld: ${/Schulter/.test(t)}`);
	await w.tap(page.getByRole('button', { name: 'Einheit speichern' }), 'Einheit speichern', { screen: true });
	await page.waitForTimeout(600);
	t = await snap(page, 'v6-nach-speichern');
	w.note(`Ergebnis: ${page.url()} · Meldung: ${/Bitte prüfen[^\n]*|Einheit nachgetragen\./.exec(t)?.[0] || '–'}`);
	if (/bearbeiten/.test(page.url())) {
		// Fehler korrigieren: offene Übungen ohne Werte „Nicht gemacht“
		for (let i = 0; i < 8 && (await page.getByRole('button', { name: 'Nicht gemacht' }).count()); i++) {
			const err = page.locator('main section.card.ex:has([aria-invalid=true]) button.notdone');
			if (!(await err.count())) break;
			await w.tap(err, 'Nicht gemacht (Übung ohne Werte)');
		}
		await w.tap(page.getByRole('button', { name: 'Einheit speichern' }), 'Einheit speichern (2. Versuch)', { screen: true });
		await page.waitForTimeout(600);
		await snap(page, 'v6-nach-speichern-2');
		w.note(`Ergebnis 2: ${page.url()}`);
	}
	w.save();

	const m = new Way(page, 'M1-V6', 'Nachtragen: Puls je Cardio-Teil und Gewicht Kurzhantel');
	await page.goto('/einheiten/bearbeiten?neu');
	await page.getByRole('button', { name: 'Weiter' }).click();
	m.taps = 3; m.steps.push('1. Tab Verlauf', '2. Nachtragen', '3. Weiter');
	await page.waitForTimeout(400);
	const hr = page.getByLabel(/^Ø Puls Ausdauer-Teil 1/);
	const cardioCount = await page.locator('main .cardio').count();
	m.note(`Ausdauer-Einträge vorbelegt: ${cardioCount}`);
	if (cardioCount) {
		if (!(await hr.isVisible().catch(() => false))) await m.tap(page.locator('main .cdet summary, main .cdet button').first(), 'Aufklappen „Intensität und Puls“');
		await m.tap(hr, 'Ø Puls Ausdauer-Teil 1', { fill: '118' });
		await snap(page, 'm1-nachtragen-puls');
		const lbl = await page.locator('main .cardio').first().locator('.details label').allInnerTexts();
		m.note(`Felder im Aufklapp-Bereich: ${lbl.map((x) => x.trim()).join(' | ')}`);
	}
	m.save();
});

test('V8 CSV-Export', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'V8', 'Einheiten als CSV exportieren');
	await w.tap(tabbar(page, '/verlauf'), 'Tab Verlauf', { screen: true });
	await w.tap(page.getByRole('link', { name: 'CSV-Export in den Einstellungen' }), 'Link CSV-Export (am Seitenende)', { screen: true });
	await page.waitForTimeout(600);
	await snap(page, 'v8-einstellungen-daten');
	const btn = page.getByRole('button', { name: /CSV|Einheiten exportieren|Exportieren/ });
	w.note(`Export-Knöpfe sichtbar ohne weiteren Tipp: ${await btn.evaluateAll((b) => b.filter((x) => x.offsetParent).map((x) => x.textContent.trim()).join(' | '))}`);
	if (!(await btn.first().isVisible().catch(() => false))) {
		const acc = page.locator('#daten summary, #daten button[aria-expanded]').first();
		if (await acc.count()) await w.tap(acc, 'Akkordeon Daten öffnen');
	}
	if (await btn.count()) await w.tap(btn, (await btn.first().innerText()).trim());
	await snap(page, 'v8-export');
	w.save();
});

test('K1 Gewicht eintragen, nachtragen, korrigieren; K2 Ziel', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'K1a', 'Gewicht heute eintragen');
	await w.tap(tabbar(page, '/koerper'), 'Tab Körper', { screen: true });
	await snap(page, 'k1-koerper');
	await snap(page, 'k1-koerper-ganz', { full: true });
	await w.tap(page.getByLabel('Gewicht in kg'), 'Gewicht', { fill: '86,9' });
	await w.tap(page.getByRole('button', { name: 'Eintragen' }), 'Eintragen');
	const t = await snap(page, 'k1-eingetragen');
	w.note(`Rückmeldung: ${/Heute[^\n]*kg/.exec(t)?.[0] || '–'} · Rückgängig: ${/Rückgängig/.test(t)}`);
	w.save();

	const n = new Way(page, 'K1b', 'Gewicht für gestern nachtragen (heute schon eingetragen)');
	n.taps = 1; n.steps.push('1. Tab Körper');
	await n.tap(page.getByRole('button', { name: 'Tag: anderen Tag eintragen' }), '+ Tag');
	const ex = await snap(page, 'k1b-tag');
	n.note(`Ersetzen-Hinweis bei vorhandenem Eintrag: ${/ersetz|überschreib|schon/i.test(ex)}`);
	await n.tap(page.getByLabel('Gewicht in kg'), 'Gewicht', { fill: '87,1' });
	await n.tap(page.getByRole('button', { name: 'Eintragen' }), 'Eintragen');
	await snap(page, 'k1b-eingetragen');
	n.save();

	const k = new Way(page, 'K1c', 'Älteren Eintrag korrigieren');
	k.taps = 1; k.steps.push('1. Tab Körper');
	const acc = page.locator('#eintraege summary, #eintraege button[aria-expanded]').first();
	if (await acc.count()) await k.tap(acc, 'Akkordeon Einträge');
	await k.tap(page.getByRole('button', { name: /Eintrag bearbeiten/ }).nth(2), 'Eintrag (3. Zeile)', { screen: true });
	await snap(page, 'k1c-sheet');
	await k.tap(page.getByRole('dialog').getByLabel(/Gewicht/).first(), 'Gewicht', { fill: '88,0' });
	await k.tap(page.getByRole('dialog').getByRole('button', { name: 'Speichern' }), 'Speichern');
	await snap(page, 'k1c-gespeichert');
	k.save();

	const g = new Way(page, 'K2', 'Zielgewicht ändern');
	g.taps = 1; g.steps.push('1. Tab Körper');
	await page.evaluate(() => scrollTo(0, 0));
	const cell = page.locator('.tl-kpi-cell', { hasText: 'Ziel' }).first();
	await g.tap(cell, 'Kennzahl Ziel', { screen: true });
	await snap(page, 'k2-sheet');
	await g.tap(page.getByRole('dialog').getByLabel(/Zielgewicht/), 'Zielgewicht', { fill: '80' });
	await g.tap(page.getByRole('dialog').getByRole('button', { name: 'Speichern' }), 'Speichern');
	const t2 = await snap(page, 'k2-gespeichert');
	g.note(`Rückgängig nach Zieländerung: ${/Rückgängig/.test(t2)}`);
	g.save();
});

test('K2b Ziel ohne Körperdaten, K5 eigener Messwert', async ({ page }) => {
	await setup(page, { body: false });
	const g = new Way(page, 'K2b', 'Erstes Zielgewicht festlegen (leerer Körper)');
	await g.tap(tabbar(page, '/koerper'), 'Tab Körper', { screen: true });
	await snap(page, 'k2b-leer', { full: true });
	const goal = page.getByRole('button', { name: /Ziel festlegen/ });
	if (await goal.count()) {
		await g.tap(goal, 'Ziel festlegen', { screen: true });
		await snap(page, 'k2b-sheet');
		await g.tap(page.getByRole('dialog').getByLabel(/Zielgewicht/), 'Zielgewicht', { fill: '80' });
		await g.tap(page.getByRole('dialog').getByRole('button', { name: 'Speichern' }), 'Speichern');
	} else g.note('„Ziel festlegen“ fehlt im leeren Zustand');
	g.save();

	const m = new Way(page, 'K5', 'Eigenen Messwert anlegen (Wade, cm) und eintragen');
	m.taps = 1; m.steps.push('1. Tab Körper');
	await m.tap(page.getByRole('button', { name: /Körperfett, Umfänge und mehr/ }), 'Körperfett, Umfänge und mehr');
	await snap(page, 'k5-mehr', { full: true });
	const add = page.getByRole('button', { name: 'Messwert hinzufügen' });
	if (!(await add.isVisible().catch(() => false))) {
		const adj = page.getByRole('button', { name: /Felder anpassen/ });
		if (await adj.count()) await m.tap(adj, 'Felder anpassen');
	}
	await m.tap(add, 'Messwert hinzufügen', { screen: true });
	await snap(page, 'k5-sheet');
	const dlg = page.getByRole('dialog');
	await m.tap(dlg.getByLabel('Name'), 'Name', { fill: 'Wade' });
	const cm = dlg.getByRole('radio', { name: 'cm' }).or(dlg.getByRole('button', { name: 'cm', exact: true }));
	if (await cm.count()) await m.tap(cm, 'Einheit cm');
	await m.tap(dlg.getByLabel(/^Von/), 'Von', { fill: '20' });
	await m.tap(dlg.getByLabel(/^Bis/), 'Bis', { fill: '60' });
	await snap(page, 'k5-sheet-ausgefuellt');
	await m.tap(dlg.getByRole('button', { name: 'Hinzufügen' }), 'Hinzufügen');
	await snap(page, 'k5-danach', { full: true });
	const wade = page.getByLabel(/Wade/).first();
	if (await wade.count()) await m.tap(wade, 'Wert Wade', { fill: '38' });
	m.note('Danach noch „Eintragen“ (ggf. mit Gewicht) nötig');
	m.save();
});

test('K3 Sonstige Aktivität eintragen', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'K3', 'Sonstige Aktivität eintragen (Rad 45 min)');
	await w.tap(tabbar(page, '/koerper'), 'Tab Körper', { screen: true });
	await w.tap(page.getByRole('link', { name: 'Aktivität eintragen' }), 'Aktivität eintragen (Seitenende)', { screen: true });
	await snap(page, 'k3-form', { full: true });
	const t0 = await page.evaluate(() => document.body.innerText);
	w.note(`Dauer vorbelegt: ${await page.getByLabel('Dauer (Minuten)').inputValue()} · Intensität vorbelegt: ${/mittel/i.test(t0)}`);
	await w.tap(page.getByRole('radio', { name: 'Radfahren' }), 'Art Radfahren');
	await w.tap(page.getByLabel('Dauer (Minuten)'), 'Dauer', { fill: '45' });
	await w.tap(page.getByRole('button', { name: 'Speichern' }), 'Speichern', { screen: true });
	await page.waitForTimeout(600);
	const t = await snap(page, 'k3-gespeichert');
	w.note(`Ziel nach Speichern: ${page.url()} · Meldung: ${/Aktivität gespeichert[^\n]*/.exec(t)?.[0] || '–'}`);
	w.save();
	const v = new Way(page, 'K3b', 'Sonstige Aktivität über Verlauf → Nachtragen');
	await v.tap(tabbar(page, '/verlauf'), 'Tab Verlauf', { screen: true });
	await v.tap(page.getByRole('link', { name: 'Nachtragen: Einheit' }), 'Nachtragen', { screen: true });
	await v.tap(page.locator('a.tl-choice.outside'), 'Sonstige Aktivität', { screen: true });
	await snap(page, 'k3b-form');
	v.note('ab hier wie K3 (Art, Dauer, Speichern) = +3');
	v.taps += 3;
	v.save();
});

test('K4 Fortschrittsfoto hinzufügen und vergleichen', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'K4', 'Fortschrittsfoto hinzufügen');
	await w.tap(tabbar(page, '/koerper'), 'Tab Körper', { screen: true });
	await w.tap(page.getByTestId('photos-link'), 'Fortschrittsfotos (Seitenende)', { screen: true });
	await page.waitForURL(/fotos/);
	await snap(page, 'k4-fotos-leer');
	const b64 = await page.evaluate(async () => {
		const c = new OffscreenCanvas(300, 400); const x = c.getContext('2d'); x.fillStyle = 'slategray'; x.fillRect(0, 0, 300, 400);
		const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 })).arrayBuffer());
		let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s);
	});
	const add = page.getByRole('button', { name: /Erstes Foto|Foto hinzufügen/ });
	const chooser = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
	await w.tap(add, 'Erstes Foto / Foto hinzufügen');
	const fc = await chooser;
	if (fc) {
		await fc.setFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') });
		w.taps++; w.steps.push(`${w.taps}. Foto in der Dateiauswahl wählen (Gerät, gezählt)`); w.screens++;
		await page.getByRole('dialog').waitFor({ timeout: 8000 }).catch(() => {});
		await snap(page, 'k4-sheet-speichern');
		const save = page.getByRole('dialog').getByRole('button', { name: 'Speichern' });
		if (await save.count()) await w.tap(save, 'Speichern');
		await page.waitForTimeout(1200);
		await snap(page, 'k4-gespeichert');
	} else w.note('keine Dateiauswahl ausgelöst');
	w.save();
	const v = new Way(page, 'K4b', 'Zwei Fotos vergleichen');
	v.taps = 2; v.steps.push('1. Tab Körper', '2. Fortschrittsfotos');
	const cmp = page.getByRole('radio', { name: 'Vergleich' });
	if (await cmp.count()) { await v.tap(cmp, 'Vergleich'); await snap(page, 'k4-vergleich'); v.note('mit nur einem Foto: Satz statt Vergleich erwartet'); }
	v.save();
});

test('I8 Bearbeiten: Neuladen mitten in der Korrektur', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'I8-V5', 'Bearbeiten unterbrochen (Neuladen)');
	const dialogs = [];
	page.on('dialog', (d) => { dialogs.push(d.type()); d.accept().catch(() => {}); });
	await page.goto('/verlauf?tab=einheiten');
	await page.locator('a[href*="bearbeiten?id=ps7"]').first().click();
	await page.getByRole('button', { name: 'Bearbeiten' }).click();
	await page.getByLabel(/^Gewicht Bankdrücken \(Kurzhantel\) Satz 1/).fill('30');
	await page.reload();
	await page.waitForTimeout(800);
	const t = await snap(page, 'i8-nach-neuladen');
	w.note(`Nach Neuladen: Modus ${/Einheit bearbeiten/.test(t) ? 'Bearbeiten' : 'Leseansicht'}; Wert 30 noch da: ${/30 kg|30,0/.test(t) || (await page.getByLabel(/^Gewicht Bankdrücken \(Kurzhantel\) Satz 1/).inputValue().catch(() => '')) === '30'}`);
	w.note(`Browser-Dialoge beim Neuladen (Bearbeiten): ${dialogs.join(', ') || 'keine'}`);
	w.save();
});

test('I8b Nachtragen: Neuladen mitten im Formular', async ({ page }) => {
	await setup(page);
	const w = new Way(page, 'I8-V6', 'Nachtragen unterbrochen (Neuladen)');
	const dialogs = [];
	page.on('dialog', (d) => { dialogs.push(d.type()); d.accept().catch(() => {}); });
	await page.goto('/einheiten/bearbeiten?neu');
	await page.getByRole('button', { name: 'Weiter' }).click();
	await page.locator('main textarea').fill('Notiz Test');
	await page.reload();
	await page.waitForTimeout(800);
	const t2 = await snap(page, 'i8-nachtragen-neuladen');
	w.note(`Browser-Dialoge beim Neuladen: ${dialogs.join(', ') || 'keine'}`);
	w.note(`Nachtragen nach Neuladen: ${/Was hast du gemacht/.test(t2) ? 'zurück auf Schritt 1, Eingaben weg' : 'Formular steht'}`);
	w.save();
});

test('I7 Puls vertippt im Bearbeiten', async ({ page }) => {
	const db = await setup(page);
	const w = new Way(page, 'I7-V5', 'Ø Puls vertippt (1210 statt 121) und gespeichert');
	await page.goto('/einheiten/bearbeiten?id=ps7');
	await page.getByRole('button', { name: 'Bearbeiten' }).click();
	await w.tap(page.getByLabel(/^Ø Puls Ausdauer-Teil 1/), 'Ø Puls Ausdauer-Teil 1 = 1210', { fill: '1210' });
	const t = await snap(page, 'i7-puls-vertippt');
	w.note(`Feldfehler vor dem Speichern: ${/30|230|Puls:/.test(t.split('AUSDAUER')[1] || '')}`);
	await w.tap(page.getByRole('button', { name: 'Änderungen speichern' }), 'Änderungen speichern', { screen: true });
	await page.waitForTimeout(800);
	const t2 = await snap(page, 'i7-nach-speichern');
	const c = db.cardio_logs.find((x) => x.id === 'psc7_0');
	w.note(`Nach Speichern: URL ${page.url()} · Meldung ${/Änderungen gespeichert\.|Bitte prüfen[^\n]*/.exec(t2)?.[0] || '–'} · avg_hr am Server ${c?.avg_hr}`);
	w.save();
});
