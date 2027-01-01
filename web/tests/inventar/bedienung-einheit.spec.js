// Bedienungsprüfung „Einheit“ (docs/pruefkatalog.md, Abschnitt I; Wege E1–E21, N1, Pflichtfälle M1–M3).
// Nur Inventar mit Tippzählung und Messungen, kein Test im engeren Sinn.
// Start: npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-einheit.spec.js --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions, startRoutine, endTraining, goToStep, openPart, moreAction, setEffort, skipBlock, blockSkippable } from '../helpers/mock-api.js';

const OUT = 'build-stats/bedienung/einheit';
const T0 = new Date('2026-12-14T15:55:00Z'); // Montag, 16:55 in Wien (Plantag 16:00)
const ago = (d, h = 17) => { const t = new Date(T0.getTime() - d * 86400e3); t.setHours(h, 0, 0, 0); return t.toISOString(); };

function richPreset({ hantel = false } = {}) {
	const base = presetRoutines();
	const list = [];
	for (let w = 0; w < 4; w++) {
		const bump = (4 - w) * 2.5;
		list.push({ started: ago(w * 7 + 3), kind: 'kraft', title: 'Ganzkörper · Kraft', duration_min: 55, shoulder: 1, rpe: 7, sets: [
			{ key: 'bp', kg: 60 + bump, reps: 16 }, { key: 'bp', kg: 60 + bump, reps: 16 },
			{ key: 'lz', kg: 35, reps: 12 }, { key: 'br', kg: 40 + bump, reps: 12 }, { key: 'br', kg: 40 + bump, reps: 10 },
			...(hantel ? [{ key: 'lh_bank', kg: 50, reps: 10 }, { key: 'lh_bank', kg: 50, reps: 9 }, { key: 'kh_bank', kg: 16, reps: 10 }, { key: 'kh_bank', kg: 16, reps: 10 }] : [])
		], cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8, level: 6 }, { phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 25, level: 8 }] });
	}
	const out = { ...base, ...presetSessions(list), body_log: undefined };
	if (hantel) {
		out.templates = [...out.templates, {
			...out.templates[0], id: 'own_hx', name: 'Hanteltag', key: 'hx.1',
			blocks: [{ id: 'kraft', name: 'Kraft', hint: '', optional: false, type: 'sets', minutes: 20, items: [
				{ id: 'kraft-lh-0', exercise: 'lh_bank', sets: 3, reps: '8–10', rest: 90 },
				{ id: 'kraft-kh-1', exercise: 'kh_bank', sets: 3, reps: '8–10', rest: 90 }
			] }]
		}];
		out.user = { ...out.user, plates: { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { lh_bank: { base: 20, sides: 2 }, kh_bank: { base: 2, sides: 2 } } } };
	}
	return out;
}

const W = {}; // Wege: id → { aufgabe, tipps, screens, scroll, notes[] }
let taps = 0, screens = 0;
const tapReset = () => { taps = 0; screens = 0; };
async function tap(loc, opts = {}) { taps++; await loc.click(opts); }
async function fill(loc, v) { taps++; await loc.fill(v); await loc.blur().catch(() => {}); }
const sheet = () => { screens++; };
function way(id, aufgabe, extra = {}) { W[id] = { aufgabe, tipps: taps, screens, ...extra }; tapReset(); }

async function snap(page, name, { full = false } = {}) {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	await page.screenshot({ path: `${dir}/${name}.png`, fullPage: full });
	const text = await page.evaluate(() => document.body.innerText).catch(() => '');
	writeFileSync(`${dir}/${name}.txt`, `${page.url()}\n\n${text}\n`);
}
const dump = (name, data) => {
	const dir = `${OUT}/${test.info().project.name}`;
	mkdirSync(dir, { recursive: true });
	writeFileSync(`${dir}/${name}.json`, JSON.stringify(data, null, 2));
};
const safe = async (label, fn) => { try { await fn(); } catch (e) { const why = e.message.replace(/\s+/g, ' ').slice(0, 220); console.log(`[${test.info().project.name}] skip ${label}:`, why); W[`skip:${label}`] = why; } };
const esc = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); };
// Fläche, Farbe, Text eines Elements (für M3)
const measure = (page, sel) => page.evaluate((sel) => {
	const el = document.querySelector(sel);
	if (!el) return null;
	const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
	return { cls: el.className, w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), areaPct: Math.round((r.width * r.height) / (innerWidth * innerHeight) * 1000) / 10, bg: cs.backgroundColor, color: cs.color, visibility: cs.visibility, transform: cs.transform, text: el.innerText.replace(/\s+/g, ' ').slice(0, 120) };
}, sel);
const needsScroll = (page, loc) => loc.evaluate((el) => { const r = el.getBoundingClientRect(); const nav = document.querySelector('.stepnav, .finbar')?.getBoundingClientRect().top ?? innerHeight; return r.bottom > nav || r.top < 0; }).catch(() => null);
const restUntil = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('tl-live'))?.rest?.until ?? null);

async function begin(page, preset = richPreset()) {
	page.setDefaultTimeout(8000);
	await page.clock.install({ time: T0 });
	const db = await mockApi(page, { preset });
	await login(page);
	return db;
}

test('M3 Pausenende: Bildfolge und Fläche', async ({ page }) => {
	await begin(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await goToStep(page, 'Beinpresse');
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.locator('.set.next').first().click();
	await page.waitForTimeout(400);
	// Supersatz: erst Latzug, dann Pause
	await page.locator('.set.next').first().click();
	await page.waitForTimeout(500);
	const frames = [];
	const until = await restUntil(page);
	frames.push({ t: 'start', at: until - Date.now(), panel: await measure(page, '.rest') });
	await snap(page, 'm3-pause-00-start');
	const go = async (msBefore, name) => {
		const nowMs = await page.evaluate(() => Date.now());
		const delta = until - msBefore - nowMs;
		if (delta > 0) await page.clock.runFor(delta);
		await page.waitForTimeout(120);
		frames.push({ t: name, msToEnd: msBefore, panel: await measure(page, '.rest'), toast: await measure(page, '[data-undo-toast], .undo-toast, .tl-toast') });
		await snap(page, `m3-pause-${name}`);
	};
	await go(10_000, '01-minus10s');
	await go(3_000, '02-minus3s');
	await go(1_000, '03-minus1s');
	await go(400, '04-minus0_4s-ending');
	await go(-300, '05-plus0_3s');
	await go(-1_500, '06-plus1_5s');
	await go(-10_000, '07-plus10s');
	// reduzierte Bewegung: zweite Pause
	await page.emulateMedia({ reducedMotion: 'reduce' });
	await page.locator('.set.next').first().click();
	await page.waitForTimeout(300);
	await page.locator('.set.next').first().click().catch(() => {});
	await page.waitForTimeout(300);
	const until2 = await restUntil(page);
	if (until2) {
		const rf = async (msBefore, name) => {
			const nowMs = await page.evaluate(() => Date.now());
			const d = until2 - msBefore - nowMs;
			if (d > 0) await page.clock.runFor(d);
			await page.waitForTimeout(80);
			frames.push({ t: `reduced-${name}`, msToEnd: msBefore, panel: await measure(page, '.rest') });
			await snap(page, `m3-pause-reduced-${name}`);
		};
		await rf(3_000, 'minus3s');
		await rf(400, 'minus0_4s');
		await rf(-500, 'plus0_5s');
	}
	dump('m3-pause', frames);
});

test('M3 Timer-Ende: Bildfolge und Ring', async ({ page }) => {
	await begin(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.locator('.timer').first().waitFor();
	await page.getByRole('button', { name: /^Start$/ }).first().click();
	const frames = [];
	const dialInfo = async (name) => {
		await page.waitForTimeout(150);
		const m = await page.evaluate(() => {
			const t = document.querySelector('.timer'), d = t?.querySelector('.dial'), f = t?.querySelector('.fill'), tm = t?.querySelector('.tm, .donec, .otc') ?? d;
			if (!t) return null;
			const r = d.getBoundingClientRect();
			return { cls: t.className, dialW: Math.round(r.width), dialTransform: getComputedStyle(d).transform, stroke: getComputedStyle(f).strokeWidth, ring: getComputedStyle(f).stroke, tmColor: getComputedStyle(tm).color, tmText: tm.innerText, dialAreaPct: Math.round((r.width * r.height) / (innerWidth * innerHeight) * 1000) / 10, glow: d.className, over: document.querySelector('.overline')?.innerText || '' };
		});
		frames.push({ t: name, ...m, restPanel: await measure(page, '.rest.show') });
		await snap(page, `m3-timer-${name}`);
	};
	await dialInfo('00-laeuft');
	await page.clock.runFor(600_000 - 12_000);
	await dialInfo('01-minus12s');
	await page.clock.runFor(4_000);
	await dialInfo('02-minus8s-ending');
	await page.clock.runFor(5_000);
	await dialInfo('03-minus3s-puls');
	await page.clock.runFor(3_400);
	await dialInfo('04-plus0_4s');
	await page.clock.runFor(2_000);
	await dialInfo('05-plus2s');
	await page.clock.runFor(30_000);
	await dialInfo('06-plus32s');
	dump('m3-timer', frames);
});

test('M3 Ende des letzten Ausdauer-Teils (ohne Übergangs-Pause)', async ({ page }) => {
	await begin(page);
	await startRoutine(page, 'Ausdauer');
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	for (let i = 0; i < 3 && !(await page.locator('.timer[data-zone2=true]').count()); i++) {
		if (await blockSkippable(page)) await skipBlock(page);
		await page.locator('.stepnav .nav.next:not(.endbtn)').click();
		await page.waitForTimeout(300);
	}
	await page.emulateMedia({ reducedMotion: 'no-preference' });
	await page.getByRole('button', { name: /^Start$/ }).first().click();
	const total = await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('tl-live')); return Object.values(l.timers)[0]?.left ?? 2700; });
	const frames = [];
	const f = async (name) => { await page.waitForTimeout(150); frames.push({ t: name, timer: await measure(page, '.timer'), rest: await measure(page, '.rest.show'), over: await page.locator('.overline').innerText().catch(() => '') }); await snap(page, `m3-ausdauer-${name}`); };
	await page.clock.runFor(total * 1000 - 4000);
	await f('minus4s');
	await page.clock.runFor(4500);
	await f('plus0_5s');
	await page.clock.runFor(60_000);
	await f('plus60s');
	dump('m3-ausdauer', frames);
});

test('M2b Steigerung verdrängt den Bezug', async ({ page }) => {
	const p = richPreset({ hantel: true });
	p.set_logs = p.set_logs.map((x) => (x.expand?.exercise?.key === 'lh_bank' ? { ...x, reps: 12 } : x));
	await begin(page, p);
	await startRoutine(page, 'Hanteltag');
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	const t = (await page.locator('section.step').innerText()).replace(/\s+/g, ' ');
	dump('m2b', { karte: t, bezugSichtbar: /Gesamtgewicht|inkl\. Stange/.test(t) });
	await snap(page, 'm2b-langhantel-mit-steigerung');
	await page.locator('.set.next').first().click();
	await page.waitForTimeout(300);
	await snap(page, 'm2b-nach-satz-reservefrage');
});

test('M1 Puls je Cardio-Teil', async ({ page }) => {
	await begin(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	tapReset();
	const card = page.locator('section.step');
	await card.waitFor();
	await snap(page, 'm1-01-aufwaermen-karte');
	const info = { pulsFeldAufKarte: await page.getByLabel(/Puls/).count(), felderVorStart: await card.locator('.nums input').count() };
	await safe('geraet', async () => {
		const btn = page.getByRole('button', { name: /^Gerät (wählen|ändern)/ }).first();
		if (await btn.count()) await tap(btn);
		await tap(page.getByRole('radio', { name: /Crosstrainer/ }).first());
	});
	await tap(page.getByRole('button', { name: /^Start$/ }).first());
	await page.clock.runFor(5_000);
	info.felderNachStart = await card.locator('.nums input').evaluateAll((l) => l.map((x) => x.getAttribute('aria-label')));
	info.pulsFeldNachStart = await card.getByLabel(/Puls/).count();
	await snap(page, 'm1-02-aufwaermen-laeuft', { full: true });
	way('M1a', 'Aufwärmen: Gerät wählen und Timer starten (Puls hier nicht möglich)', { scroll: false });
	// Puls erst im Abschluss
	await endTraining(page);
	tapReset();
	taps = 4; // Uhr, Einheit beenden, Ja, beenden (+ Weg dorthin)
	await snap(page, 'm1-03-abschluss');
	const d = await openPart(page, 'Aufwärmen'); taps++;
	await snap(page, 'm1-04-abschluss-teil-offen', { full: true });
	const hrIn = d.getByLabel(/Ø Puls/);
	info.scrollZumPuls = await needsScroll(page, hrIn);
	await hrIn.scrollIntoViewIfNeeded();
	await fill(hrIn, '128');
	await snap(page, 'm1-05-puls-eingetragen');
	// Bereich: 25 wird still verworfen?
	const d2 = await openPart(page, 'Ausdauer'); taps++;
	await d2.getByLabel(/Ø Puls/).fill('25');
	await d2.getByLabel(/Ø Puls/).blur();
	info.unplausiblerPulsMeldung = await page.locator('.fin [role=alert], .fin .err, .fin [aria-invalid=true]').count();
	await snap(page, 'm1-06-puls-unplausibel');
	way('M1b', 'Puls je Cardio-Teil im Abschluss eintragen (2 Teile)', { scroll: info.scrollZumPuls });
	dump('m1', info);
});

test('M2 Gewicht Langhantel/Kurzhanteln', async ({ page }) => {
	await begin(page, richPreset({ hantel: true }));
	await startRoutine(page, 'Hanteltag');
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	const info = {};
	const textOf = async () => (await page.locator('section.step').innerText()).replace(/\s+/g, ' ');
	info.lhKarte = await textOf();
	info.lhBezugSichtbar = /gesamt|inkl\. Stange|je Seite|je Hand|einer Hantel/i.test(info.lhKarte);
	await snap(page, 'm2-01-langhantel-karte');
	await safe('plates', async () => { await moreAction(page, 'Bankdrücken (Langhantel)', /^Scheiben: /); sheet(); await page.waitForTimeout(400); await snap(page, 'm2-02-scheibenrechner'); info.plateSheet = (await page.getByRole('dialog').last().innerText()).replace(/\s+/g, ' '); await esc(page); });
	await safe('more', async () => { await page.getByRole('button', { name: /^Mehr zu Bankdrücken \(Langhantel\)/ }).click(); await page.waitForTimeout(400); await snap(page, 'm2-03-mehr-langhantel'); info.moreLh = (await page.getByRole('dialog').innerText()).replace(/\s+/g, ' '); await esc(page); });
	await safe('hilfe', async () => {
		await page.getByRole('button', { name: /^Mehr zu Bankdrücken \(Langhantel\)/ }).click();
		await page.getByRole('dialog').getByRole('button', { name: /^Anleitung:/ }).click();
		await page.waitForTimeout(500);
		await snap(page, 'm2-04-hilfe-langhantel', { full: true });
		info.helpLh = (await page.getByRole('dialog').innerText()).replace(/\s+/g, ' ').slice(0, 900);
		await esc(page);
	});
	// Satz erfassen und Rückmeldung
	await page.locator('.set.next').first().click();
	await page.waitForTimeout(300);
	await snap(page, 'm2-05-langhantel-satz1');
	info.toastLh = await page.locator('section.step').evaluate(() => document.querySelector('[role=status]')?.innerText || '').catch(() => '');
	// Kurzhantel
	await safe('kh', async () => {
		await page.locator('.rest .skip').click().catch(() => {});
		await page.locator('.stepnav .nav.next').click();
		await page.locator('section.step h2', { hasText: 'Kurzhantel' }).waitFor();
		info.khKarte = await textOf();
		info.khBezugSichtbar = /je Hand|einer Hantel|je Hantel|gesamt/i.test(info.khKarte);
		await snap(page, 'm2-06-kurzhantel-karte');
		await moreAction(page, 'Bankdrücken (Kurzhantel)', /^Scheiben: /);
		await page.waitForTimeout(400);
		info.khPlateSheet = (await page.getByRole('dialog').last().innerText()).replace(/\s+/g, ' ');
		await snap(page, 'm2-07-kurzhantel-scheiben');
		await esc(page);
	});
	dump('m2', info);
});

test('Wege E1–E21, N1', async ({ page }) => {
	test.setTimeout(300_000);
	await begin(page);
	const proj = test.info().project.name;
	// E1 Zeitbudget
	tapReset();
	await safe('E1', async () => {
		await tap(page.getByRole('button', { name: /^Kürzer: / }).first()); sheet();
		await page.waitForTimeout(400);
		await snap(page, 'e01-budget-sheet');
		const chip = page.getByRole('dialog').getByRole('radio').first();
		await tap(chip);
		await snap(page, 'e01-budget-gewaehlt');
		await tap(page.getByRole('dialog').getByRole('button', { name: /starten/ }).first());
		await page.waitForURL(/einheit/);
		way('E1', 'Zeitbudget wählen und gekürzt starten', { scroll: false });
		await snap(page, 'e01-gekuerzt-start');
		// verwerfen und normal starten
		await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Einheit verwerfen' }).click();
		await page.waitForTimeout(300);
		await snap(page, 'e19-verwerfen-frage');
		// ohne jede Eingabe verwirft die App ohne Rückfrage
		const ask = page.getByRole('dialog', { name: 'Einheit verwerfen?' });
		if (await ask.count()) await ask.getByRole('button', { name: 'Einheit verwerfen' }).click();
		await page.waitForURL(/\/$/);
		W.E19 = { aufgabe: 'Einheit verwerfen', tipps: 3, screens: 2, scroll: false };
	});
	tapReset();
	await startRoutine(page); taps++;
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	await snap(page, 'e02-aufwaermen-start');
	// E2 Aufwärmen
	await safe('E2', async () => {
		const btn = page.getByRole('button', { name: /^Gerät (wählen|ändern)/ }).first();
		if (await btn.count()) { await tap(btn); await snap(page, 'e02-geraete'); await tap(page.getByRole('radio', { name: /Rad/ }).first()); }
		await tap(page.getByRole('button', { name: /^Start$/ }).first());
		await page.clock.runFor(30_000);
		await snap(page, 'e02-laeuft', { full: true });
		const fields = page.locator('section.step .nums input');
		if (await fields.count()) await fill(fields.first(), '110');
		await page.locator('section.step .thead .more').click();
		await page.getByRole('dialog').getByRole('button', { name: /^Ohne Timer erledigt/ }).click(); taps += 2;
		await page.waitForTimeout(300);
		await snap(page, 'e02-erledigt-uebergang');
		way('E2', 'Aufwärmen: Gerät, Timer, Gerätewert, erledigt (Puls nicht möglich, M1)', { scroll: await needsScroll(page, fields.first()) });
	});
	// E3 Schulter-Vorbereitung
	await safe('E3', async () => {
		await tap(page.locator('.rest .skip'));
		await page.locator('section.step[data-kind=check]').waitFor();
		await snap(page, 'e03-checkliste');
		const boxes = page.locator('section.step button[aria-label^="Erledigt: "]');
		const n = await boxes.count();
		let scroll = false;
		for (let i = 0; i < n; i++) { if (await needsScroll(page, boxes.nth(i))) scroll = true; await tap(boxes.nth(i)); }
		await page.waitForTimeout(300);
		await snap(page, 'e03-abgehakt');
		way('E3', `Schulter-Vorbereitung abhaken (${n} Haken)`, { scroll });
		// Weglassen-Variante nur lesen
	});
	// E4 Satz erfassen
	await safe('E4', async () => {
		await page.locator('.rest .skip').click().catch(() => {});
		await goToStep(page, 'Beinpresse');
		tapReset();
		await snap(page, 'e04-kraft-karte');
		const s1 = page.locator('.set.next').first();
		const sc = await needsScroll(page, s1);
		await tap(s1);
		await page.waitForTimeout(250);
		await snap(page, 'e04-satz1-erfasst');
		way('E4a', 'Satz mit Vorbelegung erfassen', { scroll: sc });
		await tap(page.locator('.grptabs button').nth(1));
		await tap(page.getByRole('button', { name: /^Wiederholungen Latzug.* mehr/ }).first());
		await tap(page.getByRole('button', { name: /^Gewicht Latzug.* mehr/ }).first());
		await tap(page.locator('.set.next').first());
		await snap(page, 'e04-latzug-geaendert');
		way('E4b', 'Gewicht und Wdh um je einen Schritt ändern, dann erfassen', { scroll: false });
	});
	// E6 Reserve
	await safe('E6', async () => {
		const rir = page.locator('.hl[data-line=rir], .rest').filter({ has: page.getByRole('radio') }).first(); // während der Pause im Pausen-Panel
		await rir.waitFor({ timeout: 2000 });
		await snap(page, 'e06-reserve-frage');
		await tap(rir.getByRole('radio').nth(2));
		way('E6', 'Reserve zum letzten Satz angeben', { scroll: false });
	});
	// E7 Pause ±15 s, Weiter
	await safe('E7', async () => {
		await page.locator('.rest.show').waitFor({ timeout: 2000 });
		await tap(page.getByRole('button', { name: /^\+15 s/ }));
		await tap(page.getByRole('button', { name: /^−15 s/ }));
		await snap(page, 'e07-pause');
		await tap(page.locator('.rest .skip'));
		way('E7', 'Pause länger/kürzer, überspringen', { scroll: false });
	});
	// E8 Satz korrigieren, löschen, Rückgängig
	await safe('E8', async () => {
		await tap(page.getByRole('button', { name: /^Satz 1(, neuer Bestwert)?: / }).first()); sheet();
		await page.waitForTimeout(400);
		await snap(page, 'e08-satz-aendern-sheet');
		await tap(page.getByRole('dialog').getByRole('button', { name: /^Wiederholungen.* mehr$/ }));
		await tap(page.getByRole('dialog').getByRole('button', { name: 'Speichern' }));
		way('E8a', 'Erfassten Satz korrigieren (Wdh +1)', { scroll: false });
		await tap(page.getByRole('button', { name: /^Satz 1(, neuer Bestwert)?: / }).first()); sheet();
		await tap(page.getByRole('dialog').getByRole('button', { name: 'Satz löschen' }));
		await page.waitForTimeout(300);
		await snap(page, 'e08-geloescht-rueckgaengig');
		await tap(page.getByRole('button', { name: /Rückgängig/ }).first());
		way('E8b', 'Satz löschen und zurückholen', { scroll: false });
	});
	// E9 Aufwärm- und Drop-Satz
	await safe('E9', async () => {
		await goToStep(page, 'Brustpresse');
		tapReset();
		await moreAction(page, 'Brustpresse', /^Aufwärm-\/Drop-Satz zu/); taps += 2; sheet(); sheet();
		await page.waitForTimeout(400);
		await snap(page, 'e09-plus-sheet');
		await tap(page.getByRole('dialog').getByRole('button', { name: /^Aufwärmsätze/ }));
		await page.waitForTimeout(300);
		await snap(page, 'e09-aufwaermsaetze');
		await tap(page.locator('.warm button, [data-warm] button').first()).catch(() => {});
		way('E9a', 'Aufwärmsätze anlegen und ersten erfassen', { scroll: false });
		await tap(page.locator('.set.next').first());
		await page.locator('.rest .skip').click().catch(() => {});
		await moreAction(page, 'Brustpresse', /^Aufwärm-\/Drop-Satz zu/); taps += 2; sheet(); sheet();
		await tap(page.getByRole('dialog').getByRole('button', { name: /^Drop-Satz/ })); sheet();
		await page.waitForTimeout(400);
		await snap(page, 'e09-drop-sheet');
		await tap(page.getByRole('dialog').getByRole('button', { name: 'Drop-Satz erfassen', exact: true }).first());
		way('E9b', 'Drop-Satz nach Satz 1 erfassen', { scroll: false });
	});
	// E10 Tauschen, Weglassen
	await safe('E10', async () => {
		await goToStep(page, 'Bizeps');
		tapReset();
		await moreAction(page, 'Bizeps', /Alternative für Bizeps/); taps += 2; sheet(); sheet();
		await page.waitForTimeout(500);
		await snap(page, 'e10-tauschen-sheet', { full: true });
		const opt = page.getByRole('dialog').locator('button.tl-choice, [data-suggest] button, li button').first();
		await tap(opt);
		await page.waitForTimeout(400);
		await snap(page, 'e10-getauscht');
		way('E10a', 'Übung tauschen (Vorschlag)', { scroll: false });
		W.E10b = { aufgabe: 'Übung hinzufügen während der Einheit', tipps: null, screens: null, scroll: null, note: '„Übung hinzufügen“ unter der Karte bzw. in der Übersicht' };
	});
	// E11 Supersatz: Hinweis, Reihenfolge
	await safe('E11', async () => {
		await goToStep(page, 'Rudern');
		await snap(page, 'e11-supersatz', { full: true });
		W.E11 = { aufgabe: 'Supersatz: Satz A, Satz B, Pause', tipps: 2, screens: 0, scroll: await needsScroll(page, page.locator('section.step .it').nth(1).locator('.set').first()) };
	});
	// E12 Steigerung übernehmen
	await safe('E12', async () => {
		await goToStep(page, 'Beinpresse');
		const btn = page.getByRole('button', { name: /^Übernehmen: Steigerung/ });
		W.E12 = { aufgabe: 'Steigerung übernehmen', tipps: (await btn.count()) ? 1 : null, screens: 0, scroll: false, note: (await btn.count()) ? '' : 'Beinpresse schon erfasst – Hinweis nicht mehr sichtbar' };
		await snap(page, 'e12-steigerung');
	});
	// E13 Hilfe, Verlauf und Notiz
	await safe('E13', async () => {
		tapReset();
		await tap(page.getByRole('button', { name: /(^Mehr zu |: Mehr$)/ }).first()); sheet();
		await page.waitForTimeout(400);
		await snap(page, 'e13-mehr');
		await tap(page.getByRole('dialog').getByRole('button', { name: /^Verlauf und Notiz/ })); sheet();
		await page.waitForTimeout(500);
		await snap(page, 'e13-verlauf-notiz', { full: true });
		await fill(page.getByRole('dialog').getByLabel(/Notiz zur Übung/), 'Sitz 4');
		await esc(page); taps++; // Schließen speichert die Notiz
		way('E13', 'Notiz zur Übung anlegen', { scroll: false });
	});
	// E16 Übersicht, zurück zu Offenem
	await safe('E16', async () => {
		tapReset();
		await tap(page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ })); sheet();
		await page.waitForTimeout(400);
		await snap(page, 'e16-uebersicht', { full: true });
		await esc(page);
		way('E16', 'Übersicht öffnen (Sprung = 2 Tipps)', { scroll: false });
	});
	// E14 Ausdauer-Teil
	await safe('E14', async () => {
		await goToStep(page, 'Ausdauer');
		tapReset();
		await snap(page, 'e14-ausdauer-karte', { full: true });
		await tap(page.getByRole('button', { name: /^Anpassen/ }).first());
		await tap(page.getByRole('button', { name: /^\+5: / }).first());
		await snap(page, 'e14-anpassen');
		way('E14a', 'Dauer des Ausdauer-Teils +5 min', { scroll: await needsScroll(page, page.getByRole('button', { name: /^\+5: / }).first()) });
		await tap(page.locator('section.step .thead .more'));
		await tap(page.getByRole('dialog').getByRole('button', { name: /^Weiteres Gerät/ }));
		await page.waitForTimeout(300);
		await snap(page, 'e14-weiteres-geraet');
		way('E14b', 'Weiteres Gerät anhängen', { scroll: null });
	});
	// I8 Neuladen mitten in der Einheit
	await safe('I8', async () => {
		await page.reload();
		await page.locator('section.step').waitFor();
		await snap(page, 'e21-nach-neuladen');
	});
	// E21 ohne Netz
	await safe('E21', async () => {
		await page.context().setOffline(true);
		await goToStep(page, 'Hyperextension');
		await page.locator('.set.next').first().click();
		await snap(page, 'e21-offline-satz');
		await page.context().setOffline(false);
	});
	// E18 Beenden und Abschluss
	tapReset();
	await endTraining(page); taps += 3; screens += 2;
	await snap(page, 'e18-abschluss', { full: true });
	await setEffort(page, 7); taps++;
	await safe('E18sh', async () => { const r = page.locator('.fin-sh input[type=range]'); const b = await r.boundingBox(); taps++; await page.mouse.click(b.x + b.width * 0.2, b.y + b.height / 2); W.E18shRange = { breite: Math.round(b.width), proStufePx: Math.round(b.width / 10) }; });
	await snap(page, 'e18-abschluss-ausgefuellt');
	const save = page.getByRole('button', { name: 'Speichern', exact: true });
	const sc = await needsScroll(page, save);
	await tap(save);
	await page.locator('main.done h1').waitFor();
	way('E18', 'Beenden, Anstrengung, Schulter, Speichern', { scroll: sc });
	await page.waitForTimeout(800);
	await snap(page, 'n1-zusammenfassung');
	await snap(page, 'n1-zusammenfassung-ganz', { full: true });
	const fertig = page.getByRole('link', { name: 'Fertig' });
	W.N1 = { aufgabe: 'Zusammenfassung lesen und „Fertig“', tipps: 1, screens: 1, scroll: await needsScroll(page, fertig), teilen: await page.locator('[data-share-open]').count(), health: await page.getByRole('button', { name: /Health/ }).count() };
	dump('wege', W);
	console.log(proj, JSON.stringify(W));
});

test('E20 zweites Gerät', async ({ browser }) => {
	const ctxA = await browser.newContext(test.info().project.use);
	const a = await ctxA.newPage();
	a.setDefaultTimeout(8000);
	const db = await mockApi(a, { preset: richPreset() });
	await login(a);
	await startRoutine(a);
	await a.waitForURL(/einheit/);
	await goToStep(a, 'Beinpresse');
	await a.locator('.set.next').first().click();
	await a.waitForTimeout(3000);
	const ctxB = await browser.newContext(test.info().project.use);
	const b = await ctxB.newPage();
	b.setDefaultTimeout(8000);
	await mockApi(b, { db });
	await safe('E20', async () => {
		await b.goto('/');
		await b.fill('input[type=email]', 'test@example.at');
		await b.fill('input[type=password]', 'x');
		await b.click('button:text-is("Anmelden")');
		await b.waitForTimeout(3000);
		await snap(b, 'e20-zweites-geraet-start');
		const cont = b.getByRole('link', { name: /fortsetzen|abschließen/i }).or(b.getByRole('button', { name: /fortsetzen|abschließen/i })).first();
		W.E20 = { aufgabe: 'Einheit auf zweitem Gerät fortsetzen', fortsetzenSichtbar: await cont.count() };
		if (await cont.count()) { await cont.click(); await b.waitForURL(/einheit/); await b.waitForTimeout(800); await snap(b, 'e20-zweites-geraet-einheit'); }
	});
	dump('e20', W.E20 || {});
	await ctxA.close(); await ctxB.close();
});
