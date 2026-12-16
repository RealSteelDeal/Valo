// Element-Inventar (docs/pruefkatalog.md, alle Abschnitte), Bereich Verlauf und Körper.
// Je Zustand: alle Elemente und Texte maschinell sammeln (zugeklappt und aufgeklappt), jedes bedienbare Element antippen
// (Felder ungültig/leer/gültig, Auswahl je Option, Schalter an/aus), Bild nach jedem Tipp, Ergebnis notieren.
// Sheets, die sich dabei öffnen, werden als eigener Zustand erkannt und ebenso durchgetippt (bis Tiefe 3).
// Zerstörendes kommt je Test zuletzt. Nur Bilder je Zustand im Projekt ipad.
// Start: npx playwright test -c playwright.element.config.js tests/inventar/element-verlauf-koerper.spec.js --project=iphone12 --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, presetRoutines, presetSessions } from '../helpers/mock-api.js';

const OUT = 'build-stats/element/verlauf-koerper';
const NOW = '2026-12-14T08:00:00Z'; // Montag
const DESTRUCTIVE = /löschen|entfernen|verwerfen|zurücksetzen|abmelden|Ja, /i;
// Was den Zustand dauerhaft ändert, kommt nach allen anderen Tipps des Tests
const COMMIT = /^(Verstanden|Pausieren|Übernehmen|Nicht mehr zeigen|Speichern|Eintragen|Hinzufügen|Änderungen speichern|Einheit speichern|Wählen|Verlängern|Serie beenden|Beenden)/i;

function preset({ sessions = true, acts = true, extra = 0 } = {}) {
	const p = presetRoutines();
	if (!sessions) return { ...p, activities: [] };
	const list = [];
	const dates = ['2026-11-16', '2026-11-19', '2026-11-23', '2026-11-26', '2026-11-30', '2026-12-03', '2026-12-07', '2026-12-10'];
	dates.forEach((d, i) => {
		list.push({ started: `${d}T16:00:00Z`, kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 60, shoulder: i % 3, rpe: 7, note: i === 7 ? 'Schulter rechts etwas zu spüren, Bankdrücken leichter genommen.' : '', sets: [
			{ key: 'kh_bank', kg: 16 + i, reps: 10 }, { key: 'kh_bank', kg: 16 + i, reps: 9, rpe: 2 },
			{ key: 'lh_bank', kg: 50 + i * 2.5, reps: 8 }, { key: 'lh_bank', kg: 50 + i * 2.5, reps: 8, type: i === 7 ? 'drop' : '' },
			{ key: 'bp', kg: 80 + i * 5, reps: 12, type: i === 0 ? 'warmup' : '' }, { key: 'bp', kg: 90 + i * 5, reps: 12, failure: i === 6 }
		], cardio: [
			{ phase: 'aufwaermen', role: 'warm', device: 'rad', minutes: 8, watts: 90 + i * 5, avg_hr: 112 + i },
			{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 20, level: 6, avg_hr: 132 - i }
		] });
	});
	for (let k = 0; k < extra; k++) {
		const d = new Date(Date.UTC(2026, 5, 1 + k * 4, 16));
		list.unshift({ started: d.toISOString(), kind: 'kraft', title: k === 0 ? 'Oberkörper Drücken und Ziehen mit Schulter-Vorbereitung und langem Namen' : 'Ganzkörper · Krafttag', duration_min: 55, shoulder: k % 4, rpe: 6 + (k % 3), sets: [{ key: 'kh_bank', kg: 12 + k * 0.2, reps: 10 }, { key: 'lh_bank', kg: 40 + k * 0.5, reps: 8 }, { key: 'bp', kg: 70 + k, reps: 12 }], cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'rad', minutes: 8, watts: 80 + k }] });
	}
	list.push({ started: '2026-12-12T08:00:00Z', kind: 'ausdauer', title: 'Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'laufband', minutes: 35, speed_kmh: 6.5, incline_pct: 4, avg_hr: 128 }] });
	return { ...p, ...presetSessions(list), activities: acts ? [{ id: 'act1', user: 'u1', client_id: 'ca1', started: '2026-12-13T09:00:00Z', duration_min: 90, type: 'wandern', intensity: 'mittel', km: 8, note: '' }] : [] };
}

async function setup(page, o = {}) {
	const { clock = NOW, body = true, sessions = true, more = false, extra = 0 } = o;
	const flags = { off: false, fail: false };
	await page.clock.install({ time: new Date(clock) });
	const db = await mockApi(page, { preset: preset({ sessions, acts: sessions, extra }), offline: () => flags.off, failWrites: () => flags.fail });
	db.user.profile = { sex: 'm', birth_year: 1985, weight_kg: 88, height_cm: 182, ...(body ? { goal_kg: 82 } : {}) };
	if (body) {
		db.user.body_log = Array.from({ length: 20 }, (_, i) => { const d = new Date('2026-11-23T12:00:00Z'); d.setUTCDate(d.getUTCDate() + i); return { date: d.toISOString().slice(0, 10), kg: Math.round((89 - 0.1 * i) * 10) / 10, ...(more && i % 5 === 0 ? { fat: 22 - i * 0.1, waist: 96 - i * 0.2 } : {}) }; });
		db.user.body_more = { goal: { kg: 82, start: 89, from: '2026-11-23', seen: [] } };
	}
	await login(page);
	return { db, flags };
}

// ——— im Browser: sammeln ———
function collectInPage({ scopeDialog, mark }) {
	const SEL = 'button, a[href], input, select, textarea, [role=button],[role=radio],[role=tab],[role=switch],[role=checkbox],[role=slider],[role=link], summary, [tabindex]:not([tabindex="-1"])';
	const dlgs = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter((d) => d.getBoundingClientRect().height > 0);
	const scope = scopeDialog && dlgs.length ? dlgs[dlgs.length - 1] : document.body;
	const tb = document.querySelector('nav.tabbar');
	const tbTop = tb && tb.getBoundingClientRect().top > innerHeight / 2 ? tb.getBoundingClientRect().top : innerHeight;
	const hiddenByDetails = (e) => { const d = e.closest('details:not([open])'); return d && !(e.matches('summary') && e.parentElement === d) && !e.closest('summary'); };
	const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	const rgb = (c) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); return [...cv.getImageData(0, 0, 1, 1).data]; };
	const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
	const bgOf = (e) => { for (let n = e; n; n = n.parentElement) { const c = getComputedStyle(n).backgroundColor; const v = rgb(c); const a = /rgba?\(.*,\s*([\d.]+)\)/.exec(c)?.[1]; if (c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent' && (a == null || +a > 0.5)) return v; } return rgb(getComputedStyle(document.documentElement).backgroundColor || '#fff'); };
	const contrast = (e) => { const f = lum(rgb(getComputedStyle(e).color)); const b = lum(bgOf(e)); return Math.round(((Math.max(f, b) + 0.05) / (Math.min(f, b) + 0.05)) * 10) / 10; };
	const own = (e) => [...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/[ \t\n\r\f]+/g, ' ').trim();
	const seen = new Map();
	const els = [];
	if (mark) document.querySelectorAll('[data-inv]').forEach((e) => e.removeAttribute('data-inv'));
	[...scope.querySelectorAll(SEL)].forEach((e) => {
		if (!scopeDialog && (e.closest('nav.tabbar') || e.closest('[role=dialog]'))) return;
		if (hiddenByDetails(e)) return;
		const r = e.getBoundingClientRect();
		const s = getComputedStyle(e);
		const isFile = e.matches('input[type=file]');
		if (!isFile && !(r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && !e.closest('[aria-hidden=true],[inert]'))) return;
		if (e.parentElement?.closest(SEL) && e.parentElement.closest(SEL) !== e && !e.matches('input,select,textarea')) {
			const p = e.parentElement.closest(SEL); const pr = p.getBoundingClientRect();
			if (Math.abs(pr.width - r.width) < 2 && Math.abs(pr.height - r.height) < 2) return;
		}
		const text = (e.matches('input,select,textarea') ? '' : (e.innerText || e.textContent || '')).replace(/[ \t\n\r\f]+/g, ' ').trim().slice(0, 120);
		const lab = e.labels?.[0]?.innerText?.replace(/[ \t\n\r\f]+/g, ' ').trim() || '';
		const aria = e.getAttribute('aria-label') || '';
		const role = e.getAttribute('role') || (e.tagName === 'A' ? 'link' : e.tagName === 'BUTTON' ? 'button' : e.tagName.toLowerCase());
		const type = e.getAttribute('type') || '';
		const base = `${e.tagName}|${role}|${type}|${text}|${aria}|${lab}`;
		const k = (seen.get(base) || 0) + 1; seen.set(base, k);
		const sig = `${base}#${k}`;
		const i = els.length;
		if (mark) e.setAttribute('data-inv', String(i));
		const sc = e.closest('main, [role=dialog]');
		els.push({ i, sig, tag: e.tagName.toLowerCase(), role, type, text, aria, label: lab, name: e.getAttribute('name') || '', placeholder: e.getAttribute('placeholder') || '',
			value: 'value' in e ? String(e.value).slice(0, 40) : '', w: Math.round(r.width), h: Math.round(r.height), x: Math.round(r.left), y: Math.round(r.top + (sc && sc.matches('main') ? scrollY : 0)),
			first: r.top < tbTop && r.bottom > 0 && !scopeDialog ? true : scopeDialog ? r.top < innerHeight && r.bottom > 0 : false,
			disabled: !!(e.disabled || e.getAttribute('aria-disabled') === 'true'), href: e.getAttribute('href') || '', expanded: e.getAttribute('aria-expanded') ?? (e.matches('summary') ? String(!!e.parentElement?.open) : null),
			checked: e.getAttribute('aria-checked') ?? (e.matches('input[type=checkbox],input[type=radio]') ? String(e.checked) : null),
			fs: parseFloat(s.fontSize), upper: s.textTransform === 'uppercase', bg: s.backgroundColor, inputmode: e.getAttribute('inputmode') || '', file: isFile,
			opts: e.tagName === 'SELECT' ? [...e.options].map((o) => [o.value, o.text]).slice(0, 12) : null, min: e.getAttribute('min'), max: e.getAttribute('max') });
	});
	const texts = [];
	const tseen = new Set();
	scope.querySelectorAll('p, h1, h2, h3, h4, li, label, small, span, dt, dd, legend, th, td, figcaption, summary, button, a, strong, b, em, div').forEach((e) => {
		if (!scopeDialog && (e.closest('nav.tabbar') || e.closest('[role=dialog]'))) return;
		if (hiddenByDetails(e)) return;
		const t = own(e);
		if (!t || t.length < 2 || !/[A-Za-zÄÖÜäöüß]/.test(t)) return;
		const r = e.getBoundingClientRect();
		const st = getComputedStyle(e);
		if (!(r.width > 0 && r.height > 0) || st.visibility === 'hidden') return;
		if (e.closest('[aria-hidden=true]')) return;
		const full = (e.innerText || '').replace(/[ \t\n\r\f]+/g, ' ').trim().slice(0, 400);
		const key = `${e.tagName}|${full}`;
		if (tseen.has(key)) return; tseen.add(key);
		texts.push({ tag: e.tagName.toLowerCase(), own: t, full, fs: parseFloat(st.fontSize), weight: st.fontWeight, upper: st.textTransform === 'uppercase', contrast: contrast(e),
			first: scopeDialog ? r.top < innerHeight && r.bottom > 0 : r.top < tbTop && r.bottom > 0, y: Math.round(r.top) });
	});
	const dlg = dlgs.length ? dlgs[dlgs.length - 1] : null;
	const dlgTitle = dlg ? (document.getElementById(dlg.getAttribute('aria-labelledby') || '')?.innerText || dlg.getAttribute('aria-label') || dlg.querySelector('h2,h1')?.innerText || '').trim() : '';
	return { els, texts, dialogs: dlgs.length, dlgTitle, url: location.pathname + location.search, sw: document.documentElement.scrollWidth, vw: innerWidth, h1: document.querySelector('h1')?.innerText?.trim() || '' };
}

const loose = (sig) => { const [tag, role, type, text, aria] = sig.split('|'); return `${tag}|${role}|${type}|${(text || '').slice(0, 10)}|${(aria || '').slice(0, 10)}|${sig.split('#').pop()}`; };
const slug = (s) => (s || 'x').toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'x';

async function expandAll(page, scopeDialog) {
	for (let round = 0; round < 3; round++) {
		const n = await page.evaluate((sd) => {
			const dl = [...document.querySelectorAll('[role=dialog]')].filter((d) => d.getBoundingClientRect().height > 0).pop();
			const scope = sd && dl ? dl : document.querySelector('main') || document.body;
			let c = 0;
			scope.querySelectorAll('details:not([open])').forEach((d) => { if (d.getBoundingClientRect().height > 0) { d.open = true; c++; } });
			return c;
		}, scopeDialog);
		if (!n) break;
		await page.waitForTimeout(250);
	}
}

const bodyLines = (page) => page.evaluate(() => (document.body.innerText || '').split('\n').map((x) => x.trim()).filter(Boolean)).catch(() => []);

function validFor(el) {
	const k = `${el.label} ${el.aria} ${el.placeholder} ${el.name}`.toLowerCase();
	if (el.type === 'date') return '2026-12-10';
	if (el.type === 'datetime-local') return '2026-12-13T17:00';
	if (el.type === 'time') return '17:00';
	if (/puls/.test(k)) return '125';
	if (/ziel|gewicht|kg/.test(k)) return '84,5';
	if (/minut|dauer/.test(k)) return '30';
	if (/km\b|distanz|strecke/.test(k)) return '5,2';
	if (/wdh|wiederh/.test(k)) return '10';
	if (/schulter|anstreng/.test(k)) return '3';
	if (el.tag === 'textarea' || el.type === 'text' || el.type === '' || el.type === 'search') return /name/.test(k) ? 'Wade' : 'Test-Notiz';
	return '12';
}
function invalidFor(el) {
	if (el.type === 'date') return '2031-01-01';
	if (el.type === 'datetime-local') return '2031-01-01T10:00';
	if (el.type === 'time') return '';
	if (el.tag === 'textarea' || ['text', '', 'search'].includes(el.type) && el.inputmode !== 'decimal' && el.inputmode !== 'numeric') return 'Sehr langer Text '.repeat(14).trim();
	return '9999';
}

class Inv {
	constructor(page, screen, flags, db) {
		Object.assign(this, { page, screen, flags, db, proj: test.info().project.name, rows: [], states: [], nr: 0, deferred: [], seenSheets: new Set() });
		this.dir = `${OUT}/${this.proj}`; mkdirSync(this.dir, { recursive: true });
	}
	async shot(state, name, full = false) {
		const file = `${this.screen}--${state}--${name}.png`;
		await this.page.screenshot({ path: `${this.dir}/${file}`, fullPage: full }).catch(() => {});
		return file;
	}
	async collect(scopeDialog, mark = true) { return this.page.evaluate(collectInPage, { scopeDialog, mark }); }
	/** Zustand aufnehmen: Bilder (erster Blick, ganz, dunkel, 360 px), Sammlung zugeklappt und aufgeklappt. */
	async capture(st) {
		const p = this.page;
		await p.waitForTimeout(500);
		const closed = await this.collect(st.dialog, false);
		const pics = [await this.shot(st.name, '00-erster-blick')];
		if (!st.dialog) pics.push(await this.shot(st.name, '00-ganz', true));
		if (this.proj !== 'iphone12') return { closed, open: closed, pics };
		await expandAll(p, st.dialog);
		const open = await this.collect(st.dialog, true);
		if (!st.dialog) pics.push(await this.shot(st.name, '00-aufgeklappt', true));
		await p.emulateMedia({ colorScheme: 'dark' }); await p.waitForTimeout(250);
		pics.push(await this.shot(st.name, '00-dunkel', !st.dialog));
		await p.emulateMedia({ colorScheme: 'light' });
		await p.setViewportSize({ width: 360, height: 780 }); await p.waitForTimeout(300);
		const narrow = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, vw: innerWidth, over: [...document.querySelectorAll('main *, [role=dialog] *')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 1 && getComputedStyle(e).position !== 'fixed' && !e.closest('[style*=overflow],.tablewrap,.chips,.scroll,[class*=scroll]'); }).slice(0, 5).map((e) => `${e.tagName.toLowerCase()}.${[...e.classList].join('.')} „${(e.innerText || '').slice(0, 30)}“ r=${Math.round(e.getBoundingClientRect().right)}`) }));
		pics.push(await this.shot(st.name, '00-360px', !st.dialog));
		await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(250);
		return { closed, open, pics, narrow };
	}
	async restore(st, expand = true) {
		const p = this.page;
		if (p.url().replace(/^https?:\/\/[^/]+/, '') !== st.url || st.dialog || st.forceGoto) await p.goto(st.url);
		else await p.goto(st.url);
		await p.waitForLoadState('networkidle').catch(() => {});
		if (st.ready) await st.ready(p).catch(() => {});
		await p.waitForTimeout(300);
		for (const step of st.prep || []) {
			if (typeof step === 'function') await step(p);
			else {
				await expandAll(p, step.dialog);
				const c = await this.collect(step.dialog, true);
				const m = c.els.find((e) => e.sig === step.sig) || c.els.find((e) => loose(e.sig) === loose(step.sig));
				if (!m) throw new Error(`Vorbereitung: ${step.sig} nicht gefunden`);
				await p.locator(`[data-inv="${m.i}"]`).click({ timeout: 4000 }).catch(() => p.locator(`[data-inv="${m.i}"]`).click({ force: true }));
				await p.waitForTimeout(600);
			}
		}
		if (expand) await expandAll(p, st.dialog);
		return this.collect(st.dialog, true);
	}
	async observe(before, beforeLines, extra = {}) {
		const p = this.page;
		await p.waitForTimeout(450);
		const after = await this.collect(false, false).catch(() => ({ dialogs: 0, url: '?' }));
		const lines = await bodyLines(p);
		const bset = new Set(beforeLines);
		const added = lines.filter((l) => !bset.has(l)).slice(0, 5);
		const aset = new Set(lines);
		const gone = beforeLines.filter((l) => !aset.has(l)).length;
		const dlg = after.dialogs > before.dialogs ? await p.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].filter((x) => x.getBoundingClientRect().height > 0).pop(); return (document.getElementById(d?.getAttribute('aria-labelledby') || '')?.innerText || d?.getAttribute('aria-label') || d?.querySelector('h2')?.innerText || '?').trim(); }) : '';
		const invalid = await p.evaluate(() => [...document.querySelectorAll('[aria-invalid=true]')].map((e) => e.getAttribute('aria-label') || e.labels?.[0]?.innerText || e.name).slice(0, 4)).catch(() => []);
		return { url: after.url, navigated: after.url !== before.url, dialog: dlg, closedDialog: after.dialogs < before.dialogs, added, gone, invalid, ...extra };
	}
	async act(st, el, label) {
		const p = this.page;
		const loc = p.locator(`[data-inv="${el.i}"]`);
		const res = [];
		const before = await this.collect(st.dialog, false);
		const beforeLines = await bodyLines(p);
		const dialogs = [];
		const onDlg = (d) => { dialogs.push(`${d.type()}: ${d.message().slice(0, 80)}`); d.dismiss().catch(() => {}); };
		p.on('dialog', onDlg);
		const dl = p.waitForEvent('download', { timeout: 1500 }).catch(() => null);
		const fc = p.waitForEvent('filechooser', { timeout: 1500 }).catch(() => null);
		await loc.scrollIntoViewIfNeeded().catch(() => {});
		const nr = String(++this.nr).padStart(3, '0');
		const base = `${nr}-${slug(label)}`;
		try {
			if (el.file) {
				res.push({ action: 'Dateiauswahl (verstecktes Feld, über den Knopf bedient)', file: null });
			} else if (el.tag === 'select') {
				for (const [v, t] of el.opts.slice(0, 8)) {
					await loc.selectOption(v).catch(() => {});
					const o = await this.observe(before, beforeLines);
					res.push({ action: `Option „${t}“`, ...o, file: await this.shot(st.name, `${base}-opt-${slug(t)}`) });
				}
			} else if (el.type === 'range' || el.role === 'slider') {
				for (const v of [el.min || '0', el.max || '10']) {
					await loc.evaluate((e, v) => { if ('value' in e) { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); } }, v);
					const o = await this.observe(before, beforeLines);
					res.push({ action: `Regler auf ${v}`, ...o, file: await this.shot(st.name, `${base}-wert-${v}`) });
				}
				await loc.focus().catch(() => {}); await p.keyboard.press('ArrowLeft');
				res.push({ action: 'Pfeil links', ...(await this.observe(before, beforeLines)) });
			} else if (el.tag === 'input' && ['checkbox', 'radio'].includes(el.type)) {
				for (const k of ['an', 'aus']) {
					await loc.click({ timeout: 3000 }).catch(() => loc.click({ force: true }));
					const o = await this.observe(before, beforeLines);
					res.push({ action: `Tipp (${k})`, ...o, file: await this.shot(st.name, `${base}-${k}`) });
				}
			} else if (el.tag === 'input' || el.tag === 'textarea') {
				for (const [k, v] of [['ungueltig', invalidFor(el)], ['leer', ''], ['gueltig', validFor(el)]]) {
					await loc.click({ timeout: 3000 }).catch(() => {});
					await loc.fill(v, { timeout: 3000 }).catch(async () => { await loc.evaluate((e, v) => { e.value = v; e.dispatchEvent(new Event('input', { bubbles: true })); }, v); });
					await p.keyboard.press('Tab').catch(() => {});
					const o = await this.observe(before, beforeLines);
					const val = await loc.inputValue().catch(() => '?');
					res.push({ action: `Eingabe ${k} „${v.slice(0, 24)}“ → Feld „${val.slice(0, 24)}“`, ...o, file: await this.shot(st.name, `${base}-${k}`) });
				}
			} else {
				await loc.click({ timeout: 3000 }).catch(() => loc.click({ force: true, timeout: 3000 })).catch(() => loc.dispatchEvent('click'));
				const d = await dl; const f = await fc;
				const o = await this.observe(before, beforeLines, { download: d ? d.suggestedFilename() : '', filechooser: !!f });
				o.file = await this.shot(st.name, base);
				if (el.role === 'switch' || el.role === 'checkbox' || el.expanded != null) {
					o.state2 = await loc.evaluate((e) => e.getAttribute('aria-checked') ?? e.getAttribute('aria-expanded') ?? (e.matches('summary') ? String(e.parentElement.open) : '')).catch(() => '');
				}
				if (o.navigated) {
					await p.goBack().catch(() => {});
					await p.waitForTimeout(600);
					const back = await p.evaluate(() => location.pathname + location.search);
					o.back = back; o.backOk = back === before.url;
				}
				res.push({ action: 'Tipp', ...o });
			}
		} catch (e) {
			res.push({ action: 'Fehler beim Antippen', error: String(e).slice(0, 160) });
		}
		p.off('dialog', onDlg);
		if (dialogs.length) res.push({ action: 'Browser-Dialog', note: dialogs.join(' | ') });
		return res;
	}
	async runState(st, depth = 0) {
		try { await this.restore(st, false); } catch (e) { this.states.push({ name: st.name, error: String(e).slice(0, 200) }); return; }
		if (process.env.FIRSTVIEW) {
			await this.page.waitForTimeout(500);
			const closed = await this.collect(st.dialog, false);
			const pic = await this.shot(st.name, '00-erster-blick-zu');
			this.states.push({ name: st.name, url: st.url, closed, pics: [pic] });
			writeFileSync(`${this.dir}/${this.screen}--erster-blick.json`, JSON.stringify(this.states, null, 1));
			return;
		}
		const cap = await this.capture(st);
		const record = { name: st.name, url: st.url, dialog: st.dialog ? cap.open.dlgTitle : '', h1: cap.open.h1, pics: cap.pics, narrow: cap.narrow, closed: cap.closed, open: cap.open, taps: [] };
		this.states.push(record);
		this.flush();
		if (this.proj !== 'iphone12' || st.noTap) return;
		const list = cap.open.els;
		const later = [];
		const sample = st.dialog && list.length > 30 ? new Set([...list.slice(0, 16), ...list.slice(-4)].map((e) => e.sig)) : null;
		for (const el0 of list) {
			if (sample && !sample.has(el0.sig)) { record.taps.push({ el: el0, res: [{ action: 'übersprungen: gleichartige Listenzeile (Stichprobe 16 + 4)' }] }); continue; }
			const label = el0.text || el0.aria || el0.label || el0.placeholder || el0.type || el0.tag;
			if (el0.disabled) { record.taps.push({ el: el0, res: [{ action: 'deaktiviert, nicht antippbar' }] }); continue; }
			if ((DESTRUCTIVE.test(`${el0.text} ${el0.aria}`) && st.dialog) || COMMIT.test(el0.text || el0.aria)) { later.push(el0); continue; }
			await this.tapOne(st, record, el0, label, depth);
		}
		for (const el0 of later) this.deferred.push({ st, record, el0, depth });
	}
	async tapOne(st, record, el0, label, depth) {
		let c;
		try { c = await this.restore(st); } catch (e) { record.taps.push({ el: el0, res: [{ action: 'Zustand nicht wiederherstellbar', error: String(e).slice(0, 120) }] }); return; }
		const el = c.els.find((e) => e.sig === el0.sig) || c.els.find((e) => loose(e.sig) === loose(el0.sig));
		if (!el) { record.taps.push({ el: el0, res: [{ action: 'nach Wiederherstellen nicht gefunden' }] }); return; }
		const res = await this.act(st, el, label);
		record.taps.push({ el: el0, res });
		this.flush();
		const opened = res.find((r) => r.dialog && !r.navigated);
		if (opened && depth < 3) {
			const key = opened.dialog.replace(/\d+([.,]\d+)*\.?/g, '#').replace(/(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag)/gi, 'Tag').replace(/Satz # · .*/i, 'Satz #');
			if (!this.seenSheets.has(key)) {
				this.seenSheets.add(key);
				const name = `${st.name}~sheet-${slug(opened.dialog)}`;
				this.queue.push({ ...st, name, dialog: true, prep: [...(st.prep || []), { sig: el0.sig, dialog: st.dialog }], depthNext: depth + 1 });
			}
		}
	}
	flush() { writeFileSync(`${this.dir}/${this.screen}.json`, JSON.stringify(this.states, null, 1)); }
	async run(states) {
		this.queue = [...states];
		while (this.queue.length) {
			const st = this.queue.shift();
			await this.runState(st, st.depthNext || 0);
		}
		for (const d of this.deferred) await this.tapOne(d.st, d.record, d.el0, d.el0.text || d.el0.aria, 9);
		if (!process.env.FIRSTVIEW) writeFileSync(`${this.dir}/${this.screen}.json`, JSON.stringify(this.states, null, 1));
	}
}

const tab = (name) => async (p) => { await p.getByRole('tab', { name, exact: true }).click(); await p.waitForTimeout(700); };

const SCREENS = {
	'verlauf-daten': { setup: {}, states: [
		{ name: 'ueberblick', url: '/verlauf', ready: (p) => p.getByTestId('week-sentence').waitFor({ timeout: 8000 }) },
		{ name: 'uebungen', url: '/verlauf', prep: [tab('Übungen')] },
		{ name: 'ausdauer', url: '/verlauf', prep: [tab('Ausdauer')] },
		{ name: 'schulter', url: '/verlauf', prep: [tab('Schulter')] },
		{ name: 'einheiten', url: '/verlauf', prep: [tab('Einheiten')] }
	] },
	'verlauf-jahr': { setup: { clock: '2026-12-16T18:00:00Z', extra: 30 }, states: [
		{ name: 'ueberblick-16-12', url: '/verlauf', ready: (p) => p.getByTestId('week-sentence').waitFor({ timeout: 8000 }) }
	] },
	'verlauf-leer': { setup: { sessions: false, body: false }, states: [
		{ name: 'ueberblick', url: '/verlauf' },
		{ name: 'uebungen', url: '/verlauf', prep: [tab('Übungen')] },
		{ name: 'ausdauer', url: '/verlauf', prep: [tab('Ausdauer')] },
		{ name: 'schulter', url: '/verlauf', prep: [tab('Schulter')] },
		{ name: 'einheiten', url: '/verlauf', prep: [tab('Einheiten')] }
	] },
	'verlauf-offline': { setup: {}, offlineAfterLoad: true, states: [
		{ name: 'ueberblick-kein-netz', url: '/verlauf', noTap: true },
		{ name: 'einheiten-kein-netz', url: '/verlauf', prep: [tab('Einheiten')], noTap: true }
	] },
	'einheit': { setup: {}, states: [
		{ name: 'lesen-kraft', url: '/einheiten/bearbeiten?id=ps7', ready: (p) => p.getByTestId('session-view').waitFor() },
		{ name: 'lesen-ausdauer', url: '/einheiten/bearbeiten?id=ps8', ready: (p) => p.getByTestId('session-view').waitFor() },
		{ name: 'bearbeiten', url: '/einheiten/bearbeiten?id=ps6', prep: [async (p) => { await p.getByTestId('session-view').waitFor(); await p.getByRole('button', { name: 'Bearbeiten' }).click(); await p.waitForTimeout(400); }] }
	] },
	'nachtragen': { setup: {}, states: [
		{ name: 'schritt1', url: '/einheiten/bearbeiten?neu' },
		{ name: 'schritt2', url: '/einheiten/bearbeiten?neu', prep: [async (p) => { await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForTimeout(500); }] },
		{ name: 'fehler', url: '/einheiten/bearbeiten?neu', noTap: true, prep: [async (p) => { await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForTimeout(400); await p.getByRole('button', { name: 'Einheit speichern' }).click(); await p.waitForTimeout(700); }] }
	] },
	'nachtragen-leer': { setup: { sessions: false }, states: [
		{ name: 'schritt2-ohne-vorwerte', url: '/einheiten/bearbeiten?neu', prep: [async (p) => { await p.getByRole('button', { name: 'Weiter' }).click(); await p.waitForTimeout(500); }] }
	] },
	'einheit-fehler': { setup: {}, failAfterLoad: true, states: [
		{ name: 'speichern-503', url: '/einheiten/bearbeiten?id=ps5', noTap: true, prep: [async (p) => { await p.getByTestId('session-view').waitFor(); await p.getByRole('button', { name: 'Bearbeiten' }).click(); await p.waitForTimeout(300); await p.getByLabel('Dauer (Minuten)').fill('61'); await p.getByRole('button', { name: 'Änderungen speichern' }).click(); await p.waitForTimeout(900); }] },
		{ name: 'unbekannte-id', url: '/einheiten/bearbeiten?id=gibtsnicht', noTap: true }
	] },
	'koerper-daten': { setup: { more: true }, states: [
		{ name: 'mit-ziel', url: '/koerper' },
		{ name: 'mehr-offen', url: '/koerper', prep: [async (p) => { await p.getByRole('button', { name: /Körperfett, Umfänge und mehr/ }).click(); await p.waitForTimeout(400); }] },
		{ name: 'felder-anpassen', url: '/koerper', prep: [async (p) => { await p.getByRole('button', { name: /Körperfett, Umfänge und mehr/ }).click(); await p.waitForTimeout(300); const a = p.getByRole('button', { name: /Felder anpassen/ }); if (await a.count()) await a.first().click(); await p.waitForTimeout(400); }] }
	] },
	'koerper-leer': { setup: { body: false, sessions: false }, states: [
		{ name: 'leer', url: '/koerper' }
	] },
	'aktivitaet': { setup: {}, states: [
		{ name: 'neu', url: '/koerper/aktivitaet' },
		{ name: 'bearbeiten', url: '/koerper/aktivitaet?id=act1' }
	] },
	'fotos': { setup: {}, states: [
		{ name: 'leer', url: '/koerper/fotos' },
		{ name: 'mit-fotos', url: '/koerper/fotos', init: true },
		{ name: 'speichern-sheet', url: '/koerper/fotos', dialog: true, prep: [async (p) => { await addPhoto(p, null, true); }] },
		{ name: 'vergleich', url: '/koerper/fotos', prep: [async (p) => { const r = p.getByRole('radio', { name: 'Vergleich' }); if (await r.count()) await r.click(); await p.waitForTimeout(500); }] }
	] }
};

async function addPhoto(page, date, open = false) {
	const b64 = await page.evaluate(async () => {
		const c = new OffscreenCanvas(300, 400); const x = c.getContext('2d'); x.fillStyle = 'slategray'; x.fillRect(0, 0, 300, 400); x.fillStyle = 'white'; x.fillRect(100, 60, 100, 280);
		const u = new Uint8Array(await (await c.convertToBlob({ type: 'image/jpeg', quality: 0.8 })).arrayBuffer());
		let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s);
	});
	const chooser = page.waitForEvent('filechooser', { timeout: 5000 }).catch(() => null);
	await page.getByRole('button', { name: /Erstes Foto|Foto hinzufügen/ }).first().click();
	const fc = await chooser;
	if (!fc) return false;
	await fc.setFiles({ name: 'a.jpg', mimeType: 'image/jpeg', buffer: Buffer.from(b64, 'base64') });
	await page.getByRole('dialog').waitFor({ timeout: 8000 }).catch(() => {});
	if (open) return true;
	if (date) await page.getByRole('dialog').locator('input[type=date]').fill(date).catch(() => {});
	await page.getByRole('dialog').getByRole('button', { name: 'Speichern' }).click().catch(() => {});
	await page.waitForTimeout(1500);
	return true;
}

test.describe.configure({ mode: 'parallel' });

for (const [screen, cfg] of Object.entries(SCREENS)) {
	test(`Element-Inventar ${screen}`, async ({ page }) => {
		test.setTimeout(60 * 60_000);
		page.setDefaultTimeout(10_000);
		const { db, flags } = await setup(page, cfg.setup);
		const inv = new Inv(page, screen, flags, db);
		if (screen === 'fotos') {
			// erst leer aufnehmen, dann zwei Fotos anlegen
			await inv.run([cfg.states[0]]);
			await page.goto('/koerper/fotos'); await page.waitForTimeout(600);
			await addPhoto(page, '2026-11-20');
			await addPhoto(page, '2026-12-13');
			const leer = inv.states;
			inv.states = [];
			await inv.run(cfg.states.slice(1));
			inv.states = [...leer, ...inv.states];
			if (!process.env.FIRSTVIEW) writeFileSync(`${inv.dir}/${screen}.json`, JSON.stringify(inv.states, null, 1));
			return;
		}
		if (cfg.offlineAfterLoad) {
			// erst mit Netz laden (Stand im Speicher), dann Netz weg und neu laden
			await page.goto('/verlauf'); await page.waitForTimeout(1500);
			await page.getByRole('tab', { name: 'Einheiten', exact: true }).click(); await page.waitForTimeout(1200);
			flags.off = true;
		}
		if (cfg.failAfterLoad) flags.fail = true;
		await inv.run(cfg.states);
	});
}

// Gezielte Nachprüfungen: ungültige Werte bis zum Absenden (Feld allein zeigt beim Verlassen nichts)
test('Element-Inventar gezielt', async ({ page }) => {
	test.setTimeout(10 * 60_000);
	page.setDefaultTimeout(10_000);
	const { db } = await setup(page, {});
	const dir = `${OUT}/${test.info().project.name}`; mkdirSync(dir, { recursive: true });
	const out = {};
	const txt = () => page.evaluate(() => document.body.innerText);
	const shot = (n) => page.screenshot({ path: `${dir}/gezielt--${n}.png` });
	// Körper: 9999 kg
	await page.goto('/koerper'); await page.waitForTimeout(800);
	await page.getByLabel('Gewicht in kg').fill('9999'); await page.getByRole('button', { name: 'Eintragen' }).click(); await page.waitForTimeout(600);
	await shot('koerper-9999'); out.koerper9999 = (await txt()).split('\n').filter((l) => /kg|Bitte|prüf|zwischen/i.test(l)).slice(0, 6);
	// Körper: Zukunftsdatum
	const before = db.user.body_log.length;
	await page.goto('/koerper'); await page.waitForTimeout(800);
	await page.getByLabel('Tag', { exact: true }).fill('2031-01-01').catch(() => {});
	await page.getByLabel('Gewicht in kg').fill('86,0'); await page.getByRole('button', { name: 'Eintragen' }).click(); await page.waitForTimeout(800);
	await shot('koerper-2031'); out.koerper2031 = { added: (db.user.body_log || []).length - before, last: JSON.stringify((db.user.body_log || []).slice(-1)), lines: (await txt()).split('\n').slice(0, 14) };
	// Körper: Komma/Punkt, 86.4
	await page.goto('/koerper'); await page.waitForTimeout(800);
	await page.getByLabel('Gewicht in kg').fill('86.4'); await page.getByRole('button', { name: 'Eintragen' }).click(); await page.waitForTimeout(800);
	out.koerperPunkt = (await txt()).split('\n').filter((l) => /86/.test(l)).slice(0, 5);
	// Aktivität 9999 min, Datum 2031
	await page.goto('/koerper/aktivitaet'); await page.waitForTimeout(600);
	await page.getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByLabel('Dauer (Minuten)').fill('9999'); await page.getByRole('button', { name: 'Speichern' }).click(); await page.waitForTimeout(700);
	await shot('aktivitaet-9999'); out.akt9999 = { url: page.url(), lines: (await txt()).split('\n').filter((l) => /Bitte|prüf|min|Dauer/i.test(l)).slice(0, 6) };
	await page.goto('/koerper/aktivitaet'); await page.waitForTimeout(600);
	await page.getByRole('radio', { name: 'Radfahren' }).click();
	await page.getByLabel('Datum und Startzeit').fill('2031-01-01T10:00'); await page.getByLabel('Dauer (Minuten)').fill('45');
	await page.getByRole('button', { name: 'Speichern' }).click(); await page.waitForTimeout(800);
	await shot('aktivitaet-2031'); out.akt2031 = { url: page.url(), lines: (await txt()).split('\n').filter((l) => /Bitte|prüf|Zukunft|gespeichert/i.test(l)).slice(0, 6), acts: db.activities.map((a) => a.started) };
	// Nachtragen: Zukunft
	await page.goto('/einheiten/bearbeiten?neu'); await page.waitForTimeout(600);
	await page.locator('input[type=datetime-local]').fill('2031-01-01T10:00');
	await page.getByRole('button', { name: 'Weiter' }).click(); await page.waitForTimeout(600);
	await shot('nachtragen-2031'); out.nach2031 = (await txt()).split('\n').slice(0, 12);
	// Bearbeiten: Dauer leer, speichern
	await page.goto('/einheiten/bearbeiten?id=ps4'); await page.getByTestId('session-view').waitFor();
	await page.getByRole('button', { name: 'Bearbeiten' }).click(); await page.getByLabel('Dauer (Minuten)').fill('');
	await page.waitForTimeout(400); await shot('bearbeiten-dauer-leer');
	out.bearbLeer = { btn: await page.getByRole('button', { name: /speichern|Keine Änderungen|prüfen/i }).last().innerText().catch(() => '?'), energy: (await txt()).split('\n').filter((l) => /kcal|Körperprofil/.test(l)) };
	// Bearbeiten: Gewicht 0 / Wdh 0
	const kg = page.getByLabel(/^Gewicht .* Satz 1/).first();
	await kg.fill('0'); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
	await page.getByLabel('Dauer (Minuten)').fill('60');
	await page.getByRole('button', { name: 'Änderungen speichern' }).click().catch(() => {}); await page.waitForTimeout(700);
	await shot('bearbeiten-kg-0'); out.bearbKg0 = { url: page.url(), lines: (await txt()).split('\n').filter((l) => /Bitte|prüf|gespeichert|0 kg/i.test(l)).slice(0, 6) };
	writeFileSync(`${dir}/gezielt.json`, JSON.stringify(out, null, 1));
});
