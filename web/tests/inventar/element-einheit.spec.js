// Element-Inventar „Einheit“ (Methode element-inventar-auftrag.md, Maßstab docs/pruefkatalog.md A–I).
// Je Zustand alle sichtbaren Elemente und Texte sammeln, jedes bedienbare Element antippen (iPhone 12), Bild je Tipp.
// iPad: je Zustand nur ein Bild. Kein Test im engeren Sinn, Ausgabe build-stats/element/einheit/<projekt>/.
// Start: npx playwright test -c playwright.element.config.js tests/inventar/element-einheit.spec.js --project=iphone12 --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions, startRoutine, goToStep } from '../helpers/mock-api.js';

const OUT = 'build-stats/element/einheit';
const T0 = new Date('2026-12-14T15:55:00Z'); // Mo 16:55 Wien
const ago = (d, h = 17) => { const t = new Date(T0.getTime() - d * 86400e3); t.setHours(h, 0, 0, 0); return t.toISOString(); };

function history(extra = []) {
	const list = [];
	for (let w = 0; w < 4; w++) {
		const bump = (4 - w) * 2.5;
		list.push({ started: ago(w * 7 + 3), kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 55, shoulder: 1, rpe: 7, sets: [
			{ key: 'bp', kg: 60 + bump, reps: 16 }, { key: 'bp', kg: 60 + bump, reps: 16 },
			{ key: 'lz', kg: 35, reps: 12 }, { key: 'br', kg: 40 + bump, reps: 12 }, { key: 'br', kg: 40 + bump, reps: 10 },
			...extra
		], cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8, level: 6 }, { phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 25, level: 8 }] });
	}
	return presetSessions(list);
}
function richPreset() { return { ...presetRoutines(), ...history(), body_log: undefined }; }
function emptyPreset() { return { ...presetRoutines(), body_log: undefined }; }
function specialPreset() {
	const base = presetRoutines();
	const out = { ...base, ...history([{ key: 'lh_bank', kg: 50, reps: 10 }, { key: 'kh_bank', kg: 16, reps: 10 }, { key: 'plk', kg: 0, reps: 0, seconds: 40 }]), body_log: undefined };
	out.templates = [...out.templates, {
		...out.templates[0], id: 'own_sx', name: 'Sondertag', key: 'sx.1',
		blocks: [
			{ id: 'kraft', name: 'Kraft', hint: '', optional: false, type: 'sets', minutes: 20, items: [
				{ id: 'kraft-lh-0', exercise: 'lh_bank', sets: 3, reps: '8–10', rest: 90 },
				{ id: 'kraft-kh-1', exercise: 'kh_bank', sets: 3, reps: '8–10', rest: 90 },
				{ id: 'kraft-kz-2', exercise: 'kz', sets: 2, reps: '6–8', rest: 90 },
				{ id: 'kraft-lse-3', exercise: 'lse', sets: 2, reps: '10', rest: 60 },
				{ id: 'kraft-plk-4', exercise: 'plk', sets: 2, reps: '30–45', rest: 60 }
			] },
			{ id: 'dehnen', name: 'Dehnen', hint: 'Ruhig atmen, nicht wippen.', optional: true, type: 'stretch', minutes: 4, items: [
				{ id: 'dehnen-hb-0', exercise: 'dh_hb', sets: 1, hold: 30, side: true },
				{ id: 'dehnen-wa-1', exercise: 'dh_wa', sets: 1, hold: 30, side: true }
			] }
		]
	}];
	out.user = { ...out.user, plates: { avail: [25, 20, 15, 10, 5, 2.5, 1.25], ex: { lh_bank: { base: 20, sides: 2 }, kh_bank: { base: 2, sides: 2 } } } };
	return out;
}

// ---------- Sammeln ----------
const collect = (page, scope) => page.evaluate((scope) => {
	const dialogs = [...document.querySelectorAll('[role=dialog]')].filter((d) => { const r = d.getBoundingClientRect(); return r.height > 0 && getComputedStyle(d).visibility !== 'hidden' && !d.closest('[inert]'); });
	const top = dialogs.at(-1) || null;
	const root = scope === 'dialog' ? top : document.body;
	if (!root) return { els: [], texts: [], dialog: null };
	const vis = (el) => {
		if (el.closest('[inert], [aria-hidden=true]')) return false;
		if (scope === 'page' && el.closest('[role=dialog]')) return false;
		const det = el.closest('details:not([open])');
		if (det && !el.closest('summary')) return false;
		const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
		return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.05;
	};
	const navTop = document.querySelector('.stepnav, .finbar')?.getBoundingClientRect().top ?? innerHeight;
	const fixedBar = (el) => !!el.closest('.stepnav, .finbar, .rest, header.bar, [role=dialog]');
	const norm = (t) => (t || '').replace(/[ \t\n\r]+/g, ' ').trim();
	const keyN = (t) => t.replace(/\d+:\d{2}/g, '#:##').replace(/\d+\/\d+ Sätze/g, '#/# Sätze').replace(/\d+ %/g, '# %');
	const sel = 'button, a[href], input, select, textarea, [role=button], [role=radio], [role=tab], [role=switch], [role=checkbox], [role=slider], [role=link], summary, [tabindex]:not([tabindex="-1"])';
	let n = 0;
	document.querySelectorAll('[data-inv]').forEach((e) => e.removeAttribute('data-inv'));
	const els = [...root.querySelectorAll(sel)].filter(vis).map((el) => {
		const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
		const idx = n++; el.setAttribute('data-inv', String(idx));
		const role = el.getAttribute('role') || el.tagName.toLowerCase() + (el.type && el.tagName === 'INPUT' ? `:${el.type}` : '');
		const text = norm(el.textContent || el.value || '');
		const aria = norm(el.getAttribute('aria-label') || '');
		const lab = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' ? norm(el.closest('label')?.innerText || '') : '';
		return { idx, role, text: text.slice(0, 120), aria, lab, key: keyN(`${role}|${aria || text || lab}`).slice(0, 140), w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), first: r.top >= 0 && (fixedBar(el) ? r.bottom <= innerHeight : r.bottom <= navTop), disabled: el.disabled || el.getAttribute('aria-disabled') === 'true', fs: parseFloat(cs.fontSize), upper: cs.textTransform === 'uppercase', inputmode: el.getAttribute('inputmode') || '', primary: el.classList.contains('primary') };
	});
	const tsel = 'p, h1, h2, h3, h4, li, label, small, span, b, em, summary, dt, dd, legend';
	const texts = [];
	for (const el of root.querySelectorAll(tsel)) {
		if (!vis(el)) continue;
		const own = norm([...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join(' '));
		if (!own || own.length < 2) continue;
		const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
		texts.push({ tag: el.tagName.toLowerCase(), text: norm(el.textContent).slice(0, 400), key: keyN(norm(el.textContent)).slice(0, 200), first: r.top >= 0 && (fixedBar(el) ? r.bottom <= innerHeight : r.bottom <= navTop), fs: parseFloat(cs.fontSize), upper: cs.textTransform === 'uppercase' });
	}
	const t = top ? norm(top.getAttribute('aria-label') || (top.getAttribute('aria-labelledby') && document.getElementById(top.getAttribute('aria-labelledby'))?.textContent) || top.querySelector("h2")?.textContent || '') : null;
	let kind = null;
	if (top) {
		if (t === 'Übersicht') kind = 'uebersicht-sheet';
		else if (/^Einheit( beenden\?| verwerfen\?)?$/.test(t)) kind = 'steuerung';
		else if (/ändern$/.test(t)) kind = 'satz-aendern';
		else if (t === 'Aufwärm- oder Drop-Satz') kind = 'plus';
		else if (/^Scheiben/.test(t)) kind = 'scheiben';
		else if (t === 'Wenig Zeit?') kind = 'zeitbudget';
		else if (t === 'Fehler oder Idee melden') kind = 'melden';
		else if (t === 'Pulsgurt') kind = 'pulsgurt';
		else if (t === 'Teilen') kind = 'teilen';
		else if (/Drop/.test(t)) kind = 'drop';
		else if (/^Statt /.test(t) || top.classList.contains('pickersheet')) kind = 'tauschen';
		else if ([...top.querySelectorAll('button')].some((b) => /^Hilfe zur Übung/.test(b.getAttribute('aria-label') || ''))) kind = 'mehr';
		else if (top.querySelector('textarea, input[type=search]') && /Notiz/.test(top.innerText) && !top.querySelector('input[type=search]')) kind = 'verlauf-notiz';
		else if (top.querySelector('input[type=search], input[placeholder*="Suche"], input[aria-label*="Suche"]')) kind = 'tauschen';
		else if (top.classList.contains('tl-confirm')) kind = 'fortsetzen-konflikt';
		else kind = 'hilfe';
	}
	return { els, texts, dialog: top ? { title: t, kind } : null, dialogs: dialogs.length };
}, scope);

// ---------- Register ----------
const REG = {}; // screen → { els: Map, texts: Map, states: Set, taps: [] }
const reg = (screen) => (REG[screen] ||= { els: new Map(), texts: new Map(), states: new Set(), taps: [] });
function record(screen, state, snap) {
	const r = reg(screen);
	r.states.add(state);
	for (const e of snap.els) { const x = r.els.get(e.key) || { ...e, states: [], tapped: false, results: [] }; if (!x.states.includes(state)) x.states.push(state); r.els.set(e.key, x); }
	for (const t of snap.texts) { const x = r.texts.get(t.key) || { ...t, states: [] }; if (!x.states.includes(state)) x.states.push(state); r.texts.set(t.key, x); }
}
const slug = (s) => (s || '').toLowerCase().normalize('NFKD').replace(/[^\w]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'x';

let PROJ = '';
const isPhone = () => PROJ === 'iphone12';
const dir = () => { const d = `${OUT}/${PROJ}`; mkdirSync(d, { recursive: true }); return d; };
async function shot(page, name, full = false) {
	await page.screenshot({ path: `${dir()}/${name}.png`, fullPage: full }).catch(() => {});
}
async function stateShot(page, screen, state, scope = 'page') {
	await page.waitForTimeout(250);
	const s = await collect(page, scope);
	record(screen, state, s);
	await shot(page, `${screen}--${state}--00-zustand`);
	if (isPhone()) await shot(page, `${screen}--${state}--00-ganz`, true);
	writeFileSync(`${dir()}/${screen}--${state}.json`, JSON.stringify(s, null, 1));
	return s;
}

const _openDialogKind = async (page) => (await collect(page, 'dialog')).dialog;
async function closeDialogs(page) {
	for (let i = 0; i < 4; i++) {
		const d = await page.evaluate(() => [...document.querySelectorAll('[role=dialog]')].filter((x) => x.getBoundingClientRect().height > 0).length);
		if (!d) return;
		await page.keyboard.press('Escape');
		await page.waitForTimeout(450);
	}
}

const VALID = { decimal: '42,5', numeric: '12', '': 'Test' };
const INVALID = { decimal: '-5', numeric: '9999', '': '' };

/**
 * Erkundet einen Zustand: tippt jedes noch nicht getippte Element an, Bild, Ergebnis, Rückweg.
 * ctx: { screen, state, scope: 'page'|'dialog', ensure: async () => {}, reopen: async () => {}, deny: [RegExp], max, depth }
 */
async function explore(page, ctx) {
	const { screen, state, scope = 'page', deny = [], max = 45, depth = 0 } = ctx;
	if (!isPhone()) return;
	const r = reg(screen);
	let nr = r.taps.length;
	const guard = ctx.guard ?? (scope === 'page' ? (screen === 'einheit' ? 'section.step' : screen === 'abschluss' ? '.fin' : screen === 'zusammenfassung' ? 'h1, h2' : 'body') : null);
	for (let k = 0; k < max; k++) {
		if (ctx.ensure) await ctx.ensure().catch(() => {});
		if (guard && !(await page.locator(guard).count())) { r.abbruch = `${state}: Zustand verlassen (${page.url()})`; break; }
		if (screen === 'zusammenfassung' && !(await page.getByRole('heading', { name: 'Einheit gespeichert' }).count())) { r.abbruch = `${state}: Zusammenfassung verlassen`; break; }
		const snap = await collect(page, scope);
		if (scope === 'dialog' && !snap.dialog) { if (ctx.reopen) { await ctx.reopen().catch(() => {}); continue; } break; }
		record(screen, state, snap);
		const cand = snap.els.filter((e) => !r.els.get(e.key)?.tapped && !deny.some((d) => d.test(e.key))).sort((a, b) => (a.role === 'summary') - (b.role === 'summary'));
		if (!cand.length) break;
		const e = cand[0];
		const entry = r.els.get(e.key); entry.tapped = true;
		nr++;
		const name = `${screen}--${state}--${String(nr).padStart(2, '0')}-${slug(e.aria || e.text || e.lab)}`;
		const before = { url: page.url(), dlg: snap.dialog?.title ?? null };
		const loc = page.locator(`[data-inv="${e.idx}"]`);
		const res = { nr, key: e.key, state, bild: `${name}.png` };
		try {
			if (e.disabled) {
				res.ergebnis = 'gesperrt (nicht antippbar)';
				await loc.click({ timeout: 1500, force: true }).catch(() => {});
			} else if (/^input:(text|search|number|tel|)$|^textarea$|^input$/.test(e.role) || e.role === 'input:text') {
				const mode = e.inputmode in VALID ? e.inputmode : '';
				const out = [];
				for (const [lbl, v] of [['gültig', VALID[mode]], ['ungültig', INVALID[mode] || '-1'], ['leer', '']]) {
					await loc.fill(v, { timeout: 2500 });
					await loc.blur().catch(() => {});
					await page.waitForTimeout(200);
					const fb = await loc.evaluate((el) => ({ invalid: el.getAttribute('aria-invalid'), val: el.value, alert: [...document.querySelectorAll('[role=alert], .err, .tl-err, [data-err]')].map((x) => x.innerText.trim()).filter(Boolean).join(' | ').slice(0, 160) })).catch(() => ({}));
					out.push(`${lbl} „${v}“ → Wert „${fb.val ?? '?'}“${fb.invalid === 'true' ? ', aria-invalid' : ''}${fb.alert ? `, Meldung: ${fb.alert}` : ', keine Meldung'}`);
					await shot(page, `${name}-${slug(lbl)}`);
				}
				res.ergebnis = out.join(' · ');
			} else if (e.role === 'input:range') {
				const b = await loc.boundingBox();
				await page.mouse.click(b.x + b.width * 0.3, b.y + b.height / 2);
				await page.waitForTimeout(200);
				res.ergebnis = `Regler → ${await loc.inputValue().catch(() => '?')}`;
			} else {
				await loc.click({ timeout: 3000 });
				await page.waitForTimeout(450);
			}
		} catch (err) {
			res.ergebnis = `nicht tippbar: ${err.message.split('\n')[0].slice(0, 140)}`;
			entry.fails = (entry.fails || 0) + 1;
			if (entry.fails < 2) entry.tapped = false;
		}
		const after = await collect(page, 'dialog');
		const url = page.url();
		const toast = await page.evaluate(() => [...document.querySelectorAll('[role=status], [role=alert], .tl-bubble')].filter((x) => x.getBoundingClientRect().height > 0).map((x) => x.innerText.replace(/\s+/g, ' ').trim()).filter(Boolean).join(' | ').slice(0, 220)).catch(() => '');
		if (!res.ergebnis) {
			const bits = [];
			if (url !== before.url) bits.push(`Seite → ${new URL(url).pathname}${new URL(url).search}`);
			if (after.dialog && after.dialog.title !== before.dlg) bits.push(`Sheet „${after.dialog.title}“ (${after.dialog.kind})`);
			if (!after.dialog && before.dlg) bits.push('Sheet geschlossen');
			if (toast) bits.push(`Rückmeldung: ${toast}`);
			res.ergebnis = bits.join(' · ') || 'Zustand geändert bzw. ohne sichtbare Änderung';
		}
		await shot(page, name);
		entry.results.push(res.ergebnis);
		r.taps.push(res);
		// Rückweg
		if (url !== before.url && !/\/einheit/.test(url)) {
			await page.goBack().catch(() => {});
			await page.waitForTimeout(700);
			res.rueckweg = `zurück (Browser) → ${new URL(page.url()).pathname}`;
		}
		if (after.dialog && (scope === 'page' || after.dialog.title !== before.dlg)) {
			const kind = after.dialog.kind;
			const sub = kind && kind !== 'melden' && kind !== 'teilen' && kind !== 'tauschen' && depth < 2;
			if (kind === 'tauschen' || kind === 'melden' || kind === 'teilen') record(kind, state, await collect(page, 'dialog'));
			if (sub && !REG[kind]?.explored?.has(`${state}`) && !(REG[kind]?.explored?.size >= 3)) {
				reg(kind).explored = reg(kind).explored || new Set();
				reg(kind).explored.add(state);
				const reopenThis = async () => {
					if (ctx.reopen && scope === 'dialog') await ctx.reopen();
					await page.waitForTimeout(250);
					const s2 = await collect(page, scope === 'dialog' ? 'dialog' : 'page');
					const again = s2.els.find((x) => x.key === e.key);
					if (again) await page.locator(`[data-inv="${again.idx}"]`).click({ timeout: 2500 });
					await page.waitForTimeout(450);
				};
				await explore(page, { screen: kind, state, scope: 'dialog', deny: [...deny, /Ja, verwerfen|Ja, beenden/], reopen: reopenThis, max: 30, depth: depth + 1 });
			}
			await closeDialogs(page);
			if (scope === 'dialog' && ctx.reopen) await ctx.reopen().catch(() => {});
		}
	}
	r.explored = r.explored || new Set();
}

async function begin(page, preset) {
	PROJ = test.info().project.name;
	page.setDefaultTimeout(8000);
	await page.clock.install({ time: T0 });
	const db = await mockApi(page, { preset });
	await login(page);
	return db;
}
const onStep = (page, text) => async () => {
	if (await page.locator('section.step :is(h2, h3)', { hasText: text }).count()) return;
	await closeDialogs(page);
	await goToStep(page, text);
};
const flush = (tag) => {
	const out = {};
	for (const [k, v] of Object.entries(REG)) out[k] = { states: [...v.states], els: [...v.els.values()], texts: [...v.texts.values()], taps: v.taps };
	writeFileSync(`${dir()}/register-${tag}.json`, JSON.stringify(out, null, 1));
	for (const k of Object.keys(REG)) delete REG[k];
};
const STD_DENY = [/Ja, verwerfen|Ja, beenden/, /^a\|Zur Startseite/, /Alternative für|Alternative wählen|Andere Übung wählen/];
test.describe.configure({ mode: 'parallel' });

test('A Krafttag mit Verlauf: alle Schritte, Sheets, Abschluss, Zusammenfassung', async ({ page }) => {
	test.setTimeout(900_000);
	await begin(page, richPreset());
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	// 1 Aufwärmen vor Start
	await stateShot(page, 'einheit', 'aufwaermen-vor');
	await explore(page, { screen: 'einheit', state: 'aufwaermen-vor', ensure: onStep(page, 'Aufwärmen'), deny: [...STD_DENY, /^button\|Start$|Fortsetzen|Pause$/, /Weiter: nächster|Vorschau|nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/] });
	// 2 Aufwärmen läuft
	await closeDialogs(page);
	await onStep(page, 'Aufwärmen')();
	const startBtn = page.locator('section.step').getByRole('button', { name: /^(Start|Fortsetzen)$/ }).first();
	if (await startBtn.count()) await startBtn.click();
	await page.clock.runFor(60_000);
	await stateShot(page, 'einheit', 'aufwaermen-laeuft');
	await explore(page, { screen: 'einheit', state: 'aufwaermen-laeuft', ensure: onStep(page, 'Aufwärmen'), deny: [...STD_DENY, /Erledigt:/, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/, /^button\|Pause$/] });
	// 3 Aufwärmen Ende: Timer läuft ab → Überzeit/Übergang
	await closeDialogs(page);
	await onStep(page, 'Aufwärmen')();
	const run = page.locator('section.step').getByRole('button', { name: /^(Start|Fortsetzen)$/ }).first();
	if (await run.count()) await run.click();
	const left = await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('tl-live')); return Math.max(0, ...Object.values(l.timers || {}).map((t) => (t.since ? (t.left ?? 600) - (Date.now() - t.since) / 1000 : t.left ?? 600))); });
	await page.clock.runFor(Math.max(1000, left * 1000 - 5000));
	await stateShot(page, 'einheit', 'aufwaermen-minus5s');
	await page.clock.runFor(8000);
	await stateShot(page, 'einheit', 'aufwaermen-ueberzeit');
	await explore(page, { screen: 'einheit', state: 'aufwaermen-ueberzeit', deny: [...STD_DENY, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach/], max: 8 });
	// Übergangspause nach „Erledigt“
	const done = page.getByRole('button', { name: /^Erledigt: / }).first();
	if (await done.count() && (await done.getAttribute('aria-pressed')) !== 'true') await done.click();
	await page.waitForTimeout(400);
	await stateShot(page, 'einheit', 'uebergangspause');
	await explore(page, { screen: 'einheit', state: 'uebergangspause', deny: [...STD_DENY, /Vorheriger Schritt/], max: 6 });
	// 4 Schulter-Vorbereitung: erst weglassen (geht nur vor dem ersten Haken), dann doch machen und erkunden
	await closeDialogs(page);
	await onStep(page, 'Schulter')();
	await stateShot(page, 'einheit', 'vorbereitung');
	const wl = page.locator('.skip button', { hasText: 'Weglassen' });
	if (await wl.count()) {
		await wl.click(); await page.waitForTimeout(300);
		await stateShot(page, 'einheit', 'vorbereitung-weggelassen');
		const dm = page.locator('.skip button', { hasText: 'Doch machen' });
		const e = reg('einheit');
		for (const [k, v] of e.els) if (/Weglassen$/.test(k)) { v.tapped = true; v.results.push('Block weggelassen, Warnung erscheint, Knopf wird „Doch machen“'); }
		await shot(page, 'einheit--vorbereitung--01-weglassen');
		if (await dm.count()) { await dm.click(); await page.waitForTimeout(300); for (const [k, v] of e.els) if (/Doch machen$/.test(k)) { v.tapped = true; v.results.push('zurück zum offenen Block'); } await shot(page, 'einheit--vorbereitung-weggelassen--02-doch-machen'); }
	}
	await explore(page, { screen: 'einheit', state: 'vorbereitung', ensure: onStep(page, 'Schulter'), deny: [...STD_DENY, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/] });
	// 5 Supersatz A (Beinpresse/Latzug) mit Steigerung
	await closeDialogs(page);
	await onStep(page, 'Beinpresse')();
	await stateShot(page, 'einheit', 'supersatz-vor');
	await explore(page, { screen: 'einheit', state: 'supersatz-vor', ensure: onStep(page, 'Beinpresse'), deny: [...STD_DENY, /\|Satz \d/, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/] });
	// 6 nach Satz: Reserve-Frage, Pause
	await onStep(page, 'Beinpresse')();
	await page.locator('.set.next').first().click();
	await page.waitForTimeout(300);
	await stateShot(page, 'einheit', 'nach-satz-reserve');
	await page.locator('.set.next').first().click();
	await page.waitForTimeout(400);
	await stateShot(page, 'einheit', 'pause');
	await explore(page, { screen: 'einheit', state: 'pause', ensure: onStep(page, 'Beinpresse'), deny: [...STD_DENY, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/], max: 40 });
	// Pause kurz vor Ende
	await onStep(page, 'Beinpresse')();
	await page.locator('.set.next').first().click().catch(() => {});
	await page.locator('.set.next').first().click().catch(() => {});
	await page.waitForTimeout(300);
	const until = await page.evaluate(() => JSON.parse(localStorage.getItem('tl-live'))?.rest?.until ?? null);
	if (until) {
		const now = await page.evaluate(() => Date.now());
		await page.clock.runFor(Math.max(0, until - now - 5000));
		await stateShot(page, 'einheit', 'pause-minus5s');
		await page.clock.runFor(7000);
		await stateShot(page, 'einheit', 'pause-vorbei');
	}
	// 7 weitere Supersätze und Einzelübung
	for (const [txt, st] of [['Brustpresse', 'supersatz-b'], ['Bizeps', 'supersatz-c'], ['Hyperextension', 'einzeluebung']]) {
		await closeDialogs(page);
		await onStep(page, txt)().catch(() => {});
		await stateShot(page, 'einheit', st);
		await explore(page, { screen: 'einheit', state: st, ensure: onStep(page, txt), deny: [...STD_DENY, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/], max: 30 });
	}
	// 8 Ausdauer-Teil (letzter Schritt)
	await closeDialogs(page);
	await onStep(page, 'Ausdauer')();
	await stateShot(page, 'einheit', 'ausdauer-vor');
	await explore(page, { screen: 'einheit', state: 'ausdauer-vor', ensure: onStep(page, 'Ausdauer'), deny: [...STD_DENY, /Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/, /^button\|Start$|Fortsetzen|^button\|Pause$/, /Erledigt:/] });
	await onStep(page, 'Ausdauer')();
	const st2 = page.locator('section.step').getByRole('button', { name: /^(Start|Fortsetzen)$/ }).first();
	if (await st2.count()) await st2.click();
	await page.clock.runFor(120_000);
	await stateShot(page, 'einheit', 'ausdauer-laeuft');
	await explore(page, { screen: 'einheit', state: 'ausdauer-laeuft', ensure: onStep(page, 'Ausdauer'), deny: [...STD_DENY, /Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/, /^button\|Pause$/, /Erledigt:/, /Weiteres Gerät/], max: 20 });
	// letzter Schritt nach Erledigt
	await onStep(page, 'Ausdauer')();
	const d2 = page.getByRole('button', { name: /^Erledigt: / }).first();
	if (await d2.count()) await d2.click();
	await page.waitForTimeout(500);
	await stateShot(page, 'einheit', 'letzter-schritt-erledigt');
	// 9 Kein Netz
	await page.context().setOffline(true);
	await onStep(page, 'Hyperextension')().catch(() => {});
	await page.locator('.set.next').first().click().catch(() => {});
	await page.waitForTimeout(400);
	await stateShot(page, 'einheit', 'kein-netz');
	await page.context().setOffline(false);
	// 10 Neuladen
	await page.reload();
	await page.locator('section.step').waitFor();
	await stateShot(page, 'einheit', 'nach-neuladen');
	// 11 Abschluss
	await closeDialogs(page);
	const toEnd = async () => {
		await closeDialogs(page);
		if (await page.locator('.fin').count()) return;
		await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Einheit beenden' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Ja, beenden' }).click();
		await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	};
	// Steuerung → Beenden-Frage als Zustand
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.waitForTimeout(400);
	await stateShot(page, 'steuerung', 'menu', 'dialog');
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit beenden' }).click();
	await page.waitForTimeout(300);
	await stateShot(page, 'steuerung', 'beenden-frage', 'dialog');
	await page.getByRole('dialog').getByRole('button', { name: 'Ja, beenden' }).click();
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	await stateShot(page, 'abschluss', 'leer');
	const openAll = async () => { await toEnd(); for (const d of await page.locator('.fin details:not([open]) > summary').all()) await d.click().catch(() => {}); await page.waitForTimeout(300); };
	await openAll();
	await stateShot(page, 'abschluss', 'aufgeklappt');
	await shot(page, 'abschluss--aufgeklappt--ganz', true);
	await explore(page, { screen: 'abschluss', state: 'aufgeklappt', ensure: openAll, deny: [/Einheit speichern/, /^summary/, ...STD_DENY], max: 70 });
	await explore(page, { screen: 'abschluss', state: 'leer', ensure: toEnd, deny: [/Einheit speichern/, ...STD_DENY], max: 20 });
	await toEnd();
	await page.locator('.finbar').scrollIntoViewIfNeeded().catch(() => {});
	await stateShot(page, 'abschluss', 'ausgefuellt');
	await shot(page, 'abschluss--ausgefuellt--ganz', true);
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page.waitForTimeout(900);
	await stateShot(page, 'zusammenfassung', 'mit-bestwerten');
	await explore(page, { screen: 'zusammenfassung', state: 'mit-bestwerten', deny: [/^a\|Fertig/, /^a\|Alle Einheiten/, /Wochenplan ansehen/], max: 20 });
	// Links zuletzt
	const links = [];
	for (const n of ['Wochenplan ansehen', 'Alle Einheiten', 'Fertig']) {
		const l = page.getByRole('link', { name: n }).first();
		if (!(await l.count())) continue;
		await l.click(); await page.waitForTimeout(700);
		links.push(`${n} → ${new URL(page.url()).pathname}${new URL(page.url()).search}`);
		await shot(page, `zusammenfassung--links--${slug(n)}`);
		const key = `a|${n}`; const x = reg('zusammenfassung').els.get(key); if (x) { x.tapped = true; x.results.push(links.at(-1)); }
		if (n !== 'Fertig') { await page.goBack(); await page.waitForTimeout(800); await shot(page, `zusammenfassung--links--${slug(n)}-zurueck`); links.push(`zurück → ${new URL(page.url()).pathname}, Zusammenfassung noch da: ${await page.getByRole('heading', { name: 'Einheit gespeichert' }).count() > 0}`); }
	}
	writeFileSync(`${dir()}/links-A.json`, JSON.stringify(links, null, 1));
	flush('A');
});

test('B Sondertag: Langhantel, Kurzhantel, Gegengewicht, Eigengewicht, Zeit, Dehnen', async ({ page }) => {
	test.setTimeout(900_000);
	await begin(page, specialPreset());
	await startRoutine(page, 'Sondertag');
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	const D = [...STD_DENY, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/];
	for (const [txt, st] of [['Langhantel', 'langhantel'], ['Kurzhantel', 'kurzhantel'], ['Klimmz', 'gegengewicht'], ['Liegestütz', 'eigengewicht'], ['Unterarmstütz', 'zeit']]) {
		await closeDialogs(page);
		await onStep(page, txt)().catch(() => {});
		await stateShot(page, 'einheit', st);
		await explore(page, { screen: 'einheit', state: st, ensure: onStep(page, txt), deny: D, max: 35 });
	}
	// Stoppuhr läuft
	await closeDialogs(page);
	await onStep(page, 'Unterarmstütz')();
	const sw = page.getByRole('button', { name: /^Start: Stoppuhr/ }).first();
	if (await sw.count()) { await sw.click(); await page.clock.runFor(35_000); await stateShot(page, 'einheit', 'zeit-stoppuhr-laeuft'); await explore(page, { screen: 'einheit', state: 'zeit-stoppuhr-laeuft', ensure: onStep(page, 'Unterarmstütz'), deny: D, max: 6 }); }
	// Dehnen
	await closeDialogs(page);
	await onStep(page, 'Dehn')().catch(() => {});
	await stateShot(page, 'einheit', 'dehnen');
	await explore(page, { screen: 'einheit', state: 'dehnen', ensure: onStep(page, 'Dehn'), deny: [...STD_DENY, /Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/], max: 20 });
	await stateShot(page, 'einheit', 'dehnen-letzter-schritt');
	// Tauschen (Picker) eigens: Kurzhantel, noch ohne Satz
	await closeDialogs(page);
	await onStep(page, 'Kurzhantel')().catch(() => {});
	const alt = page.getByRole('button', { name: /^Alternative für Bankdrücken \(Kurzhantel/ }).first();
	if (await alt.count()) {
		await alt.click(); await page.waitForTimeout(600);
		await stateShot(page, 'tauschen', 'offen', 'dialog');
		const reopen = async () => { if (!(await page.getByRole('dialog').count())) { await onStep(page, 'Kurzhantel')().catch(() => {}); await page.getByRole('button', { name: /^Alternative für Bankdrücken \(Kurzhantel/ }).first().click(); await page.waitForTimeout(600); } };
		await explore(page, { screen: 'tauschen', state: 'offen', scope: 'dialog', reopen, deny: [/Brustpresse|Bankdrücken|Liegestütz|Flys|Fliegende|Butterfly|Dips|Schräg|Push|Kabel|Maschine|Kurzhantel|Langhantel|Übernehmen|Statt/], max: 25 });
		await reopen();
		const s1 = page.getByRole('dialog').getByRole('searchbox').first();
		if (await s1.count()) { await s1.fill('Bizeps'); await page.waitForTimeout(500); await stateShot(page, 'tauschen', 'suche-bizeps', 'dialog'); await s1.fill('xyzq'); await page.waitForTimeout(500); await stateShot(page, 'tauschen', 'suche-leer', 'dialog'); }
		await closeDialogs(page); await reopen();
		const first = page.getByRole('dialog').locator('button.tl-choice, li button').first();
		if (await first.count()) { await first.click(); await page.waitForTimeout(600); await stateShot(page, 'einheit', 'getauscht'); }
	}
	flush('B');
});

test('C Neues Konto ohne Verlauf: Zeitbudget, gekürzt, Ausdauertag mit Überzeit, Verwerfen', async ({ page }) => {
	test.setTimeout(900_000);
	await begin(page, emptyPreset());
	// Zeitbudget auf Start
	const wz = page.getByRole('button', { name: 'Wenig Zeit?', exact: true }).first();
	await wz.waitFor({ timeout: 8000 }).catch(() => {});
	await stateShot(page, 'start', 'neu');
	if (await wz.count()) {
		await wz.click(); await page.waitForTimeout(500);
		await stateShot(page, 'zeitbudget', 'offen', 'dialog');
		await explore(page, { screen: 'zeitbudget', state: 'offen', scope: 'dialog', reopen: async () => { if (!(await page.getByRole('dialog').count())) { await page.getByRole('button', { name: 'Wenig Zeit?', exact: true }).first().click(); await page.waitForTimeout(500); } }, deny: [/starten/i], max: 25 });
		await closeDialogs(page);
		await page.getByRole('button', { name: 'Wenig Zeit?', exact: true }).first().click(); await page.waitForTimeout(500);
		await page.getByRole('dialog').getByRole('radio').first().click().catch(() => {});
		await page.getByRole('dialog').getByRole('button', { name: /starten/i }).first().click();
		await page.waitForURL(/einheit/);
	} else {
		await startRoutine(page);
		await page.waitForURL(/einheit/);
	}
	await page.locator('section.step').waitFor();
	await stateShot(page, 'einheit', 'gekuerzt-neu');
	await onStep(page, 'Beinpresse')().catch(() => {});
	await stateShot(page, 'einheit', 'neu-kraft-ohne-verlauf');
	await explore(page, { screen: 'einheit', state: 'neu-kraft-ohne-verlauf', ensure: onStep(page, 'Beinpresse'), deny: [...STD_DENY, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/], max: 30 });
	// Übersicht mit Kürzung
	await closeDialogs(page);
	await page.getByRole('button', { name: /^\d+\/\d+ Übersicht/ }).click(); await page.waitForTimeout(400);
	await stateShot(page, 'uebersicht-sheet', 'gekuerzt', 'dialog');
	await closeDialogs(page);
	// Verwerfen
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit verwerfen' }).click();
	await page.waitForTimeout(300);
	await stateShot(page, 'steuerung', 'verwerfen-frage', 'dialog');
	await page.getByRole('dialog').getByRole('button', { name: 'Ja, verwerfen' }).click();
	await page.waitForURL(/\/$/);
	await page.waitForTimeout(600);
	await shot(page, 'steuerung--verwerfen-frage--99-ja-verwerfen-ergebnis');
	{ const x = reg('steuerung'); for (const [k, v] of x.els) if (/Ja, verwerfen/.test(k)) { v.tapped = true; v.results.push(`Seite → / (${(await page.locator('body').innerText()).includes('Rückgängig') ? 'mit' : 'ohne'} Rückgängig)`); } }
	// Ausdauertag mit Überzeit
	await startRoutine(page, 'Mittwoch · Ausdauer');
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	await stateShot(page, 'einheit', 'ausdauertag-aufwaermen-ohne-geraet');
	await explore(page, { screen: 'einheit', state: 'ausdauertag-aufwaermen-ohne-geraet', deny: [...STD_DENY, /nächster Schritt|Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/, /^button\|Start$|Erledigt/], max: 20 });
	await closeDialogs(page);
	await onStep(page, 'Ausdauer')();
	await page.locator('section.step').getByRole('button', { name: /^(Start|Fortsetzen)$/ }).first().click();
	const total = await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('tl-live')); return Math.max(...Object.values(l.timers || {}).map((t) => t.left ?? 2700)); });
	await page.clock.runFor(total * 1000 + 90_000);
	await stateShot(page, 'einheit', 'ausdauer-ueberzeit-letzter');
	await explore(page, { screen: 'einheit', state: 'ausdauer-ueberzeit-letzter', deny: [...STD_DENY, /Vorheriger Schritt/, /^button\|Danach|^button\|Noch offen/, /Erledigt|Weiteres Gerät|Anpassen|^button\|[+−]\d/], max: 8 });
	await closeDialogs(page);
	// Beenden über „Beenden“ unten (zurück zum letzten Schritt, falls die Übersicht weggesprungen ist)
	await onStep(page, 'Ausdauer')().catch(() => {});
	const be = page.locator('.stepnav .endbtn');
	if (await be.count()) { await be.click(); await page.waitForTimeout(300); await stateShot(page, 'steuerung', 'beenden-frage-unten', 'dialog'); await page.getByRole('dialog').getByRole('button', { name: 'Ja, beenden' }).click(); }
	else { await page.getByRole('button', { name: /Steuerung öffnen/ }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Einheit beenden' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Ja, beenden' }).click(); }
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	await stateShot(page, 'abschluss', 'ausdauer-ueberzeit');
	const toEnd = async () => { if (await page.locator('.fin').count()) return; await closeDialogs(page); await page.getByRole('button', { name: /Steuerung öffnen/ }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Einheit beenden' }).click(); await page.getByRole('dialog').getByRole('button', { name: 'Ja, beenden' }).click(); await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor(); };
	await explore(page, { screen: 'abschluss', state: 'ausdauer-ueberzeit', ensure: toEnd, deny: [/Einheit speichern/, ...STD_DENY], max: 50 });
	await toEnd();
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page.waitForTimeout(900);
	await stateShot(page, 'zusammenfassung', 'ausdauer-neu');
	await explore(page, { screen: 'zusammenfassung', state: 'ausdauer-neu', deny: [/^a\|/], max: 12 });
	flush('C');
});

test('D Gezielte Nachprüfungen (Bereich, Überzeit-Zeile, Kürzung, Weglassen nach Abhaken)', async ({ page }) => {
	test.setTimeout(300_000);
	test.skip(test.info().project.name !== 'iphone12');
	await begin(page, specialPreset());
	const out = {};
	await startRoutine(page, 'Sondertag');
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	// (a) Karte: −5 kg und 9999 Wdh, dann Satz
	await page.getByRole('textbox', { name: 'Gewicht Bankdrücken (Langhantel)' }).fill('-5');
	await page.getByRole('textbox', { name: 'Gewicht Bankdrücken (Langhantel)' }).blur();
	await page.locator('.set.next').first().click();
	await page.waitForTimeout(400);
	out.karteMinus5 = await page.evaluate(() => [...document.querySelectorAll('[role=status], [role=alert], .tl-bubble')].map((x) => x.innerText.replace(/\s+/g, ' ')).join(' | '));
	out.karteSatz1 = await page.locator('[data-set$=":0"]').first().getAttribute('aria-label');
	await shot(page, 'pruefung--karte-minus5');
	// (b) Satz ändern: −5 speichern
	await page.locator('[data-set$=":0"]').first().click().catch(() => {});
	await page.waitForTimeout(400);
	if (await page.getByRole('dialog').count()) {
		await page.getByRole('dialog').getByRole('textbox', { name: /^Gewicht Satz/ }).fill('-5');
		await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click();
		await page.waitForTimeout(400);
		out.aendernMinus5 = await page.getByRole('dialog').locator('[role=alert]').innerText().catch(() => '(Sheet zu)');
		await shot(page, 'pruefung--satz-aendern-minus5');
		await closeDialogs(page);
	}
	// (c) Gegengewicht: Hinweiszeile abgeschnitten?
	await onStep(page, 'Klimmz')();
	out.erstesMal = await page.evaluate(() => [...document.querySelectorAll('section.step .last .lt, section.step .last')].map((e) => ({ t: e.textContent.trim(), sw: e.scrollWidth, cw: e.clientWidth, to: getComputedStyle(e).textOverflow })));
	await page.setViewportSize({ width: 360, height: 780 });
	await page.waitForTimeout(300);
	out.erstesMal360 = await page.evaluate(() => [...document.querySelectorAll('section.step .last .lt')].map((e) => ({ t: e.textContent.trim(), sw: e.scrollWidth, cw: e.clientWidth })));
	await shot(page, 'pruefung--gegengewicht-360');
	await page.setViewportSize({ width: 390, height: 844 });
	// (d) Dehnen: abhaken, dann Weglassen
	await onStep(page, 'Dehn')();
	for (const b of await page.locator('section.step button.chk').all()) await b.click();
	await page.waitForTimeout(300);
	out.weglassenNachAbhaken = await page.locator('.skip button', { hasText: 'Weglassen' }).count();
	await shot(page, 'pruefung--dehnen-abgehakt');
	await closeDialogs(page);
	await onStep(page, 'Dehn')();
	if (out.weglassenNachAbhaken) { await page.locator('.skip button', { hasText: 'Weglassen' }).click(); await page.waitForTimeout(300); await shot(page, 'pruefung--dehnen-abgehakt-weggelassen'); out.nachWeglassen = (await page.locator('section.step').innerText()).replace(/\s+/g, ' ').slice(0, 300); }
	// (e) aria-live der Pause
	out.pauseAriaLive = await page.evaluate(() => document.querySelector('.rest .num')?.getAttribute('aria-live'));
	writeFileSync(`${dir()}/pruefung-D1.json`, JSON.stringify(out, null, 1));
});

test('E Gezielt: Ausdauer-Minuten −5 im Abschluss, Überzeit-Zeile', async ({ page }) => {
	test.setTimeout(300_000);
	test.skip(test.info().project.name !== 'iphone12');
	await begin(page, emptyPreset());
	const out = {};
	await startRoutine(page, 'Mittwoch · Ausdauer');
	await page.waitForURL(/einheit/);
	await onStep(page, 'Ausdauer')();
	await page.locator('section.step').getByRole('button', { name: /^Start$/ }).first().click();
	await page.clock.runFor(2700_000 + 30_000);
	out.overline = await page.evaluate(() => { const e = document.querySelector('.overline'); return e ? { deco: getComputedStyle(e).textDecorationLine, text: e.textContent } : null; });
	await shot(page, 'pruefung--ueberzeit-zeile');
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit beenden' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Ja, beenden' }).click();
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	const det = page.locator('.fin details.part').filter({ hasText: 'Ausdauer' }).first();
	if (!(await det.evaluate((d) => d.open))) await det.locator('summary').click();
	await page.getByRole('textbox', { name: 'Ausdauer-Minuten' }).fill('-5');
	await page.getByRole('textbox', { name: 'Ausdauer-Minuten' }).blur();
	await page.waitForTimeout(300);
	out.teaser = (await det.locator('summary').innerText()).replace(/\s+/g, ' ');
	await shot(page, 'pruefung--minuten-minus5');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page.waitForTimeout(800);
	out.zusammenfassung = (await page.locator('body').innerText()).replace(/\s+/g, ' ').slice(0, 400);
	await shot(page, 'pruefung--minuten-minus5-gespeichert', true);
	writeFileSync(`${dir()}/pruefung-E.json`, JSON.stringify(out, null, 1));
});

test('F Dunkel und 360 px: Kernzustände', async ({ page }) => {
	test.setTimeout(300_000);
	test.skip(test.info().project.name !== 'iphone12');
	await page.emulateMedia({ colorScheme: 'dark' });
	await begin(page, richPreset());
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await page.locator('section.step').waitFor();
	const both = async (name) => {
		await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(250);
		await shot(page, `dunkel--${name}`);
		await page.setViewportSize({ width: 360, height: 780 }); await page.waitForTimeout(250);
		await shot(page, `dunkel-360--${name}`);
		const hs = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
		await page.setViewportSize({ width: 390, height: 844 });
		return hs;
	};
	const qs = {};
	qs.aufwaermen = await both('aufwaermen');
	await onStep(page, 'Beinpresse')();
	qs.supersatz = await both('supersatz');
	await page.locator('.set.next').first().click(); await page.locator('.set.next').first().click(); await page.waitForTimeout(400);
	qs.pause = await both('pause');
	await onStep(page, 'Ausdauer')();
	await page.locator('section.step').getByRole('button', { name: /^Start$/ }).first().click();
	await page.clock.runFor(28 * 60_000 + 20_000);
	qs.ueberzeit = await both('ausdauer-ueberzeit');
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click(); await page.waitForTimeout(300);
	qs.steuerung = await both('steuerung');
	await page.getByRole('dialog').getByRole('button', { name: 'Einheit beenden' }).click();
	await page.getByRole('dialog').getByRole('button', { name: 'Ja, beenden' }).click();
	await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
	qs.abschluss = await both('abschluss');
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await page.waitForTimeout(800);
	qs.zusammenfassung = await both('zusammenfassung');
	writeFileSync(`${dir()}/pruefung-F-querscroll.json`, JSON.stringify(qs, null, 1));
});
