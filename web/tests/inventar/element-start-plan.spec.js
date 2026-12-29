// Element-Inventar Start und Plan (docs/pruefkatalog.md, alle Abschnitte; Methode element-inventar-auftrag.md).
// Je Bildschirm und Zustand: alle bedienbaren Elemente und Textblöcke sammeln, jedes bedienbare Element antippen
// (vorher Zustand zurücksetzen: Mock-DB, localStorage, Seite), Ergebnis und Bild ablegen. Kein Test im engeren Sinn.
// Start: npx playwright test -c playwright.element.config.js tests/inventar/element-start-plan.spec.js --project=iphone12 --reporter=line
// Mit ELEMENT_ONLY=<Teil des Namens> nur passende Zustände.
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, loginOnly, presetRoutines, presetNewAccount, presetSessions } from '../helpers/mock-api.js';

const OUT = 'build-stats/element/start-plan';
test.describe.configure({ mode: 'parallel' });
const dir = () => { const d = `${OUT}/${test.info().project.name}${process.env.ELEMENT_TAG || ''}`; mkdirSync(d, { recursive: true }); return d; };
const slug = (s) => String(s || '').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28).toLowerCase() || 'x';

// ---------- Bestand (wie bedienung-start-plan) ----------
const at = (iso, sets, extra = {}) => ({ started: iso, kind: 'kraft', title: 'Ganzkörper · Krafttag', template: 'own_gk', duration_min: 55, shoulder: 1, rpe: 7, sets, cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8 }], ...extra });
const SETS = (kg) => [{ key: 'bp', kg, reps: 12 }, { key: 'bp', kg, reps: 11 }, { key: 'lz', kg: 35, reps: 12 }, { key: 'br', kg: 30, reps: 12 }];
const MI = (iso) => ({ started: iso, kind: 'ausdauer', title: 'Mittwoch · Ausdauer', template: 'own_mi', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 35 }] });
function stock(extra = []) {
	const p = presetRoutines();
	const hist = [at('2026-11-23T15:00:00Z', SETS(55)), at('2026-11-27T15:00:00Z', SETS(57.5)), at('2026-11-30T15:00:00Z', SETS(57.5)), MI('2026-12-02T07:00:00Z'),
		at('2026-12-04T15:00:00Z', SETS(60)), at('2026-12-07T15:00:00Z', SETS(60)), at('2026-12-11T15:00:00Z', SETS(60)), ...extra];
	return { ...p, ...presetSessions(hist) };
}
function many() {
	const p = stock();
	const base = p.templates[0];
	const names = ['Oberkörper Push mit sehr langem Namen für die Liste', 'Unterkörper · Beine und Gesäß', 'Rücken & Schulter-Reha (Physio-Vorgabe)', 'Kurz-Zirkel 20 min', 'Urlaub Hotel-Fitnessraum', 'Dehnen am Abend', 'Ausdauer Intervall Laufband'];
	const extra = names.map((name, i) => ({ ...structuredClone(base), id: `own_x${i}`, key: `x${i}.own`, name, updated: `2026-12-0${i + 1} 00:00:00.000Z` }));
	return { ...p, templates: [...p.templates, ...extra] };
}

// ---------- Sammeln im Browser ----------
const COLLECT = (rootSel) => {
	const root = rootSel ? [...document.querySelectorAll(rootSel)].filter((e) => e.getClientRects().length).pop() : document.body;
	if (!root) return { items: [], texts: [] };
	const vh = innerHeight; const vw = innerWidth;
	const tb = document.querySelector('nav.tabbar');
	const tbr = tb && tb.getBoundingClientRect();
	const fold = tbr && tbr.width > tbr.height && tbr.top > vh / 2 && !rootSel ? tbr.top : vh;
	const probe = document.createElement('i'); probe.style.cssText = 'display:none;background:var(--primary)'; document.body.append(probe);
	const primaryBg = getComputedStyle(probe).backgroundColor; probe.remove();
	const shown = (el) => { if (!el.getClientRects().length) return false; const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || cs.display === 'none') return false; if (el.closest('[aria-hidden=true],[inert]') && !el.closest('[role=dialog]')) return !rootSel ? false : true; return true; };
	const closedDetails = (el) => { let d = el.parentElement?.closest('details'); while (d) { if (!d.open) return true; d = d.parentElement?.closest('details'); } return false; };
	const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
	const rgb = (s) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = 'rgba(0,0,0,0)'; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
	const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
	const bgOf = (el) => { let e = el; while (e) { const c = getComputedStyle(e).backgroundColor; const a = rgb(c); if (a[3] > 0.5) return a.slice(0, 3); e = e.parentElement; } return document.documentElement.dataset.mode === 'dark' ? [0, 0, 0] : [255, 255, 255]; };
	const contrast = (el) => { const cs = getComputedStyle(el); const fg = rgb(cs.color); const bg = bgOf(el); if (fg.length === 4 && fg[3] < 1) { fg[0] = fg[0] * fg[3] + bg[0] * (1 - fg[3]); fg[1] = fg[1] * fg[3] + bg[1] * (1 - fg[3]); fg[2] = fg[2] * fg[3] + bg[2] * (1 - fg[3]); } const a = lum(fg), b = lum(bg); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100; };
	const nameOf = (el) => (el.getAttribute('aria-label') || (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' ? (el.labels?.[0]?.innerText || el.placeholder || el.name || el.id) : el.innerText) || el.title || '').replace(/[ \t\n\r]+/g, ' ').trim().slice(0, 90);
	const SEL = 'button, a[href], input, select, textarea, [role=button], [role=radio], [role=tab], [role=switch], [role=checkbox], [role=slider], [role=link], summary, [tabindex]:not([tabindex="-1"])';
	const seen = new Map();
	const items = [];
	document.querySelectorAll('[data-inv]').forEach((e) => e.removeAttribute('data-inv'));
	[...root.querySelectorAll(SEL)].forEach((el) => {
		if (!shown(el) && !(el.tagName === 'INPUT' && el.closest('label') && shown(el.closest('label')))) return;
		if (el.matches('input[type=hidden]')) return;
		if (!rootSel && el.closest('[role=dialog]')) return;
		const r = el.getBoundingClientRect();
		const role = el.getAttribute('role') || (el.tagName === 'A' ? 'link' : el.tagName === 'INPUT' ? `input:${el.type}` : el.tagName.toLowerCase());
		const name = nameOf(el);
		const vis = (el.innerText || '').replace(/[ \t\n\r]+/g, ' ').trim().slice(0, 90);
		const k0 = `${role}|${name}`;
		const n = seen.get(k0) || 0; seen.set(k0, n + 1);
		const cs = getComputedStyle(el);
		const tgt = el.tagName === 'INPUT' && r.width < 4 && el.closest('label') ? el.closest('label').getBoundingClientRect() : r;
		const idx = items.length;
		el.setAttribute('data-inv', String(idx));
		items.push({
			idx, key: `${k0}#${n}`, role, tag: el.tagName.toLowerCase(), type: el.type || '', name, visible: vis, aria: el.getAttribute('aria-label') || '', title: el.title || '',
			w: Math.round(tgt.width), h: Math.round(tgt.height), x: Math.round(tgt.left), y: Math.round(tgt.top + scrollY), firstView: tgt.top >= 0 && tgt.bottom <= fold + 1 && tgt.top < fold, disabled: !!(el.disabled || el.getAttribute('aria-disabled') === 'true'),
			inDetails: closedDetails(el), primary: (cs.backgroundColor === primaryBg && cs.backgroundColor !== 'rgba(0, 0, 0, 0)') || el.classList.contains('primary'), upper: cs.textTransform === 'uppercase', fs: parseFloat(cs.fontSize), inputmode: el.getAttribute('inputmode') || '', href: el.getAttribute('href') || '',
			checked: el.getAttribute('aria-checked') ?? el.getAttribute('aria-expanded') ?? (el.checked != null ? String(el.checked) : null), inTabbar: !!el.closest('nav.tabbar'), inline: !!el.closest('p') && el.tagName === 'A', contrast: vis ? contrast(el) : null
		});
	});
	const texts = [];
	const tseen = new Set();
	root.querySelectorAll('p, h1, h2, h3, h4, li, label, small, span, dt, dd, legend, strong, b, em, figcaption, div, summary, a, button').forEach((el) => {
		if (!rootSel && el.closest('[role=dialog]')) return;
		const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').replace(/[ \t\n\r]+/g, ' ').trim();
		if (!own || !/[A-Za-zÄÖÜäöü0-9]/.test(own)) return;
		if (!el.getClientRects().length) return;
		const cs = getComputedStyle(el);
		if (cs.visibility === 'hidden' || cs.display === 'none') return;
		const full = (el.innerText || own).replace(/[ \t\n\r]+/g, ' ').trim().slice(0, 400);
		const r = el.getBoundingClientRect();
		const k = `${el.tagName}|${full}`; if (tseen.has(k)) return; tseen.add(k);
		const fw = parseInt(cs.fontWeight, 10);
		texts.push({ tag: el.tagName.toLowerCase(), text: full, own, fs: parseFloat(cs.fontSize), fw, upper: cs.textTransform === 'uppercase', contrast: contrast(el), large: parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.66 && fw >= 700), firstView: r.top >= 0 && r.top < fold, inDetails: closedDetails(el), inTabbar: !!el.closest('nav.tabbar'), y: Math.round(r.top + scrollY), raw: own.includes(' ') ? 'nbsp' : '' });
	});
	return { items, texts, scrollW: document.documentElement.scrollWidth, vw, docH: document.documentElement.scrollHeight };
};

// ---------- Prüfregeln (maschinell) ----------
const RULES = [
	['B2', /\b(Hier kannst du|Diese Seite zeigt|Hier erscheinen|einfach|optimal|individuell|eventuell|in der Regel|nahtlos|mühelos|Entdecke)\b|^Hinweis:|nicht nur .* sondern auch|\bUps\b|später erneut/i, 'Floskel'],
	['B5', /[A-Za-zäöüÄÖÜ]\s*(→|->)\s*[A-Za-zäöüÄÖÜ]/, 'Pfeilkette'],
	['B6', /Krafttag|Wochenziel|Rahmen ändern|Benachrichtigung|Trainingsplan|Zone 2|Weiteres Cardio|Ausdauer zusammen|Weitere Einheiten|Aktivitäten außerhalb|Gerät frei|Upload|\bBug\b|Setzung|Gestaltungsentscheidung|Training (starten|beenden|fortsetzen)|Datum und Uhrzeit|\boffline\b|Auswertung/i, 'Wortliste'],
	['B6r', /(^|[^(])\bRIR\b(?![^(]*\))/, 'RIR außerhalb Klammer'],
	['B7u', /\d ?(?:–\d+)? (kg|min|s|km|km\/h|kcal|%|cm|h|Wdh\.?)(?![A-Za-zäöü])/, 'Zahl und Einheit mit normalem Leerzeichen'],
	['B7d', /(^|[^\d])0\d\.\d{1,2}\.|(^|[^\d])\d{1,2}\.0\d\./, 'Datum mit führender Null'],
	['B7z', /z\. B\./, 'z. B. mit normalem Leerzeichen'],
	['B9', /^(0|–|-)$/, 'Kachel mit 0 oder Strich'],
	['B10', /^(OK|Ok|Okay)$/, 'Knopf „OK“'],
	['B8', /Hat nicht geklappt\.?$|Fehler$|Error|undefined|null|NaN|\[object/i, 'Fehlertext/Programmwert']
];
function checkText(t, where) {
	const out = [];
	const s = t.text;
	for (const [id, re, what] of RULES) if (re.test(s)) out.push({ id, what, text: s.slice(0, 160), where });
	if (t.fs < 12 && !t.inTabbar) out.push({ id: 'D2', what: `Schrift ${t.fs} px`, text: s.slice(0, 80), where });
	const need = t.large ? 3 : 4.5;
	if (t.contrast != null && t.contrast < need) out.push({ id: 'G3', what: `Kontrast ${t.contrast} < ${need}`, text: s.slice(0, 80), where });
	if (t.firstView && !t.inDetails && /[.!?]/.test(s) && t.tag === 'p') {
		for (const sent of s.split(/(?<=[.!?])\s+/)) { const n = sent.split(/\s+/).filter((w) => /[A-Za-zäöü]/.test(w)).length; if (n > 15) out.push({ id: 'B4', what: `Satz mit ${n} Wörtern im ersten Blick`, text: sent.slice(0, 160), where }); }
	}
	if (t.firstView && /\(.{8,}\)/.test(s) && t.tag === 'p') out.push({ id: 'B4k', what: 'Klammer-Einschub im ersten Blick', text: s.slice(0, 160), where });
	return out;
}
function checkItem(it, where) {
	const out = [];
	const minOk = it.inline ? 24 : 44;
	if (!it.inTabbar && (it.h < minOk || it.w < minOk) && it.w > 3) out.push({ id: 'E1', what: `Ziel ${it.w}×${it.h} px`, text: it.name, where });
	if (it.aria && it.visible && it.visible.length > 1 && !it.aria.toLowerCase().startsWith(it.visible.split(/\s/)[0].toLowerCase()) && it.role !== 'input:text') out.push({ id: 'G1', what: `aria-label beginnt nicht mit sichtbarem Text („${it.visible.slice(0, 40)}“)`, text: it.aria, where });
	if (it.tag === 'input' && /text|number|search|time|email|password|tel|^$/.test(it.type) && it.fs && it.fs < 16) out.push({ id: 'E5', what: `Eingabe ${it.fs} px`, text: it.name, where });
	if (it.tag === 'input' && it.type === 'text' && /kg|cm|min|Gewicht|Zahl|Sätze|Wdh/i.test(it.name) && !it.inputmode) out.push({ id: 'E5', what: 'Zahlenfeld ohne inputmode', text: it.name, where });
	if (it.contrast != null && it.contrast < 4.5 && !it.disabled) out.push({ id: 'G3', what: `Kontrast ${it.contrast}`, text: it.name, where });
	if (!it.name) out.push({ id: 'G1', what: 'Element ohne Namen', text: `${it.role} @${it.x},${it.y}`, where });
	return out;
}

// ---------- Zustände ----------
// open(page): öffnet ggf. Sheet; root: Selektor für Sheet; url: Seite nach dem Anmelden
const _routineOpen = (id) => async (page) => { await page.goto(`/plan/routine?id=${id}`); await page.locator('input[aria-label="Name der Routine"]').waitFor({ timeout: 8000 }).catch(() => {}); };
const dlg = '[role=dialog]';
async function ownExercise(p) {
	await p.goto('/plan/uebungen');
	await p.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click();
	const d = p.getByRole('dialog');
	await d.getByLabel('Name').fill('Hip Thrust Maschine');
	await d.getByRole('button', { name: 'Gesäß', exact: true }).first().dispatchEvent('click');
	await d.getByRole('radio', { name: /Hüfte/ }).first().dispatchEvent('click');
	await d.getByRole('button', { name: 'Übung anlegen' }).dispatchEvent('click');
	await p.getByRole('button', { name: 'Hip Thrust Maschine bearbeiten' }).waitFor();
	await p.waitForTimeout(500);
}
const STATES = [
	// Start
	{ screen: 'start', state: 'trainingstag-morgens', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/' },
	{ screen: 'start', state: 'nach-planzeit-abends', clock: '2026-12-14T19:30:00Z', preset: () => stock(), url: '/' },
	{ screen: 'start', state: 'erledigt', clock: '2026-12-14T19:30:00Z', preset: () => stock([at('2026-12-14T15:00:00Z', SETS(62.5))]), url: '/' },
	{ screen: 'start', state: 'ruhetag', clock: '2026-12-17T08:00:00Z', preset: () => stock([at('2026-12-14T15:00:00Z', SETS(62.5)), MI('2026-12-16T07:00:00Z')]), url: '/' },
	{ screen: 'start', state: 'verpasst', clock: '2026-12-15T08:30:00Z', preset: () => stock(), url: '/' },
	{ screen: 'start', state: 'wochenende', clock: '2026-12-19T09:00:00Z', preset: () => stock([at('2026-12-14T15:00:00Z', SETS(62.5)), MI('2026-12-16T07:00:00Z'), at('2026-12-18T15:00:00Z', SETS(62.5))]), url: '/' },
	{ screen: 'start', state: 'neues-konto', clock: '2026-12-14T08:00:00Z', preset: () => presetNewAccount({ onboarding: { state: 'later' } }), url: '/', newAccount: true },
	{ screen: 'start', state: 'neues-konto-standardplan', clock: '2026-12-14T08:00:00Z', preset: () => presetNewAccount({ standard: true }), url: '/', newAccount: true },
	{ screen: 'start', state: 'laufende-einheit', clock: '2026-12-14T15:00:00Z', preset: () => stock(), url: '/', live: true },
	{ screen: 'start', state: 'upload-wartet', clock: '2026-12-14T15:00:00Z', preset: () => stock(), url: '/', pending: true },
	{ screen: 'start', state: 'kein-netz-upload-wartet', clock: '2026-12-14T15:00:00Z', preset: () => stock(), url: '/', pending: true, offline: true },
	{ screen: 'start', state: 'dunkel', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/', dark: true, noTap: true },
	{ screen: 'start', state: 'breite-360', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/', w360: true, noTap: true },
	// Start-Sheets
	{ screen: 'sheet-umplanen', state: 'verpasst', clock: '2026-12-15T08:30:00Z', preset: () => stock(), url: '/', root: dlg, open: async (p) => { const o = p.getByRole('button', { name: 'Verschieben oder auslassen' }); await (await o.count() ? o : p.getByTestId('catch-up')).first().click(); } },
	{ screen: 'sheet-wenig-zeit', state: 'start', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/', root: dlg, open: async (p) => p.locator('.today-card').getByRole('button', { name: 'Wenig Zeit?' }).first().click() },
	{ screen: 'sheet-schnellzugriff', state: 'start', clock: '2026-12-14T06:00:00Z', preset: () => stock(), url: '/', root: dlg, open: async (p) => p.getByRole('button', { name: 'Schnellzugriff anpassen' }).click() },
	{ screen: 'sheet-tipp-optionen', state: 'laufende-einheit', clock: '2026-12-14T15:00:00Z', preset: () => stock(), url: '/', live: true, root: dlg, open: async (p) => p.getByRole('button', { name: 'Weitere Optionen zum Tipp' }).first().click() },
	{ screen: 'sheet-tipp-warum', state: 'laufende-einheit', clock: '2026-12-14T15:00:00Z', preset: () => stock(), url: '/', live: true, root: dlg, open: async (p) => p.locator('.start-tip, article.tipcard').first().getByRole('button', { name: /^Warum/ }).first().click() },
	// Plan
	{ screen: 'plan', state: 'standard', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan' },
	{ screen: 'plan', state: 'viel-inhalt', clock: '2026-12-14T08:00:00Z', preset: () => many(), url: '/plan' },
	{ screen: 'plan', state: 'neues-konto', clock: '2026-12-14T08:00:00Z', preset: () => presetNewAccount({ onboarding: { state: 'later' } }), url: '/plan', newAccount: true },
	{ screen: 'plan', state: 'laufende-einheit', clock: '2026-12-14T15:00:00Z', preset: () => stock(), url: '/plan', live: true },
	{ screen: 'plan', state: 'dunkel', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', dark: true, noTap: true },
	{ screen: 'plan', state: 'breite-360', clock: '2026-12-14T08:00:00Z', preset: () => many(), url: '/plan', w360: true, noTap: true },
	{ screen: 'sheet-wochenplan-tag', state: 'montag', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', root: dlg, open: async (p) => p.getByRole('button', { name: 'Ändern: Montag' }).click() },
	{ screen: 'sheet-wochenplan-tag', state: 'ruhetag-dienstag', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', root: dlg, open: async (p) => { await p.getByRole('radio', { name: /^Di / }).click(); await p.getByRole('button', { name: 'Einheit hinzufügen: Dienstag' }).click(); } },
	{ screen: 'sheet-routine-menue', state: 'plan', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', root: dlg, open: async (p) => p.getByRole('button', { name: 'Mehr zu Ganzkörper · Krafttag' }).click() },
	{ screen: 'sheet-umbenennen', state: 'plan', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', root: dlg, open: async (p) => { await p.getByRole('button', { name: 'Mehr zu Ganzkörper · Krafttag' }).click(); await p.getByRole('dialog').getByRole('button', { name: /Umbenennen/ }).click(); } },
	{ screen: 'sheet-neue-routine', state: 'plan', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', root: dlg, open: async (p) => p.getByRole('button', { name: 'Neue Routine' }).click() },
	{ screen: 'sheet-wenig-zeit', state: 'plan-menue', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', root: dlg, open: async (p) => { await p.getByRole('button', { name: 'Mehr zu Mittwoch · Ausdauer' }).click(); await p.getByRole('dialog').getByRole('button', { name: 'Wenig Zeit? Gekürzt starten' }).click(); } },
	{ screen: 'sheet-plancheck-warum', state: 'plan', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', root: dlg, open: async (p) => { await p.locator('[data-plancheck] summary').first().click(); await p.locator('[data-plancheck]').getByRole('button', { name: /^Warum/ }).first().click(); } },
	// Routine-Editor
	{ screen: 'routine', state: 'kraft', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk' },
	{ screen: 'routine', state: 'ausdauer', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_mi' },
	{ screen: 'routine', state: 'leer-neu', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', setup: async (p) => { await p.goto('/plan'); await p.getByRole('button', { name: 'Neue Routine' }).dispatchEvent('click'); await p.waitForTimeout(500);  const l = p.getByRole('dialog').getByRole('radio', { name: /Leer/ }); await l.first().dispatchEvent('click'); await p.getByRole('dialog').getByLabel('Name').fill('Rücken'); await p.getByRole('dialog').getByRole('button', { name: /Routine anlegen/ }).dispatchEvent('click'); await p.waitForURL(/routine/); } },
	{ screen: 'routine', state: 'sortieren', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', open: async (p) => p.getByRole('button', { name: 'Sortieren' }).first().click() },
	{ screen: 'routine', state: 'ungespeichert', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', open: async (p) => { await p.fill('input[aria-label="Name der Routine"]', 'Ganzkörper · Krafttag X'); await p.locator('input[aria-label="Name der Routine"]').blur(); } },
	{ screen: 'routine', state: 'dunkel', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', dark: true, noTap: true },
	{ screen: 'routine', state: 'breite-360', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', w360: true, noTap: true },
	{ screen: 'sheet-item', state: 'beinpresse', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', root: dlg, open: async (p) => p.locator('article[aria-label="Block Kraft"]').getByText('Beinpresse').first().click() },
	{ screen: 'sheet-cardio-block', state: 'aufwaermen', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', root: dlg, open: async (p) => p.getByText(/Gerät nach Wahl/).first().click() },
	{ screen: 'sheet-block', state: 'kraft', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', root: dlg, open: async (p) => p.getByRole('button', { name: /^Block Kraft|Mehr zum Block Kraft|Kraft bearbeiten/ }).first().click() },
	{ screen: 'sheet-picker', state: 'kraft', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', root: dlg, open: async (p) => p.locator('article[aria-label="Block Kraft"]').getByRole('button', { name: /Übungen hinzufügen|Übung hinzufügen/ }).first().click() },
	{ screen: 'sheet-picker', state: 'schulter-vorbereitung', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', root: dlg, open: async (p) => p.locator('article[aria-label*="Schulter"], article[aria-label*="Vorbereitung"]').first().getByRole('button', { name: /hinzufügen/ }).first().click() },
	{ screen: 'sheet-block-hinzufuegen', state: 'kraft', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', root: dlg, open: async (p) => p.getByRole('button', { name: /Block hinzufügen/ }).first().click() },
	{ screen: 'sheet-routine-mehr', state: 'editor', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', root: dlg, open: async (p) => p.getByRole('button', { name: /^Mehr|Weitere Optionen|Optionen/ }).first().click() },
	{ screen: 'sheet-saetze-je-gruppe', state: 'editor', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', root: dlg, open: async (p) => p.getByRole('button', { name: /Sätze je Gruppe|je Gruppe/ }).first().click() },
	// Übungen
	{ screen: 'uebungen', state: 'katalog', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/uebungen' },
	{ screen: 'uebungen', state: 'suche-ohne-treffer', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/uebungen', open: async (p) => p.getByRole('searchbox').first().fill('xyzqw') },
	{ screen: 'uebungen', state: 'breite-360', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/uebungen', w360: true, noTap: true },
	{ screen: 'sheet-neue-uebung', state: 'leer', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/uebungen', root: dlg, open: async (p) => p.getByRole('button', { name: 'Neu: eigene Übung anlegen' }).click() },
	{ screen: 'sheet-uebung-hilfe', state: 'katalog', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/uebungen', root: dlg, open: async (p) => { const r = p.locator('main li button, main li a, main [role=button]').filter({ hasText: /Beinpresse/ }).first(); await r.click(); } },
	// Nachträge: kein Netz, eigene Übung, Wochenplan anpassen?
	{ screen: 'plan', state: 'kein-netz', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', offline: true },
	{ screen: 'routine', state: 'kein-netz', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/routine?id=own_gk', offline: true },
	{ screen: 'uebungen', state: 'eigene-uebung', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/uebungen', setup: ownExercise },
	{ screen: 'sheet-uebung-bearbeiten', state: 'eigene', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/uebungen', setup: ownExercise, root: dlg, open: async (p) => p.getByRole('button', { name: 'Hip Thrust Maschine bearbeiten' }).click() },
	{ screen: 'sheet-wochenplan-anpassen', state: 'nach-ab-routinen', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan', root: dlg, open: async (p) => { await p.getByRole('button', { name: 'Neue Routine' }).dispatchEvent('click'); await p.waitForTimeout(400); await p.getByRole('dialog').getByRole('button', { name: /2 Routinen anlegen/ }).dispatchEvent('click'); await p.getByRole('dialog', { name: 'Wochenplan anpassen?' }).waitFor(); } },
	// Plan aktualisieren
	{ screen: 'aktualisieren', state: 'vorschlaege', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/aktualisieren' },
	{ screen: 'aktualisieren', state: 'neues-konto', clock: '2026-12-14T08:00:00Z', preset: () => presetNewAccount({ standard: true }), url: '/plan/aktualisieren', newAccount: true },
	{ screen: 'sheet-aktualisieren-warum', state: 'vorschlaege', clock: '2026-12-14T08:00:00Z', preset: () => stock(), url: '/plan/aktualisieren', root: dlg, open: async (p) => p.getByRole('button', { name: /^Warum/ }).first().click() }
];

const DESTRUCTIVE = /Löschen|Entfernen|Verwerfen|Ausblenden|Nicht mehr zeigen|Archiv|Abmelden|ausblenden|Rückgängig|übernehmen|Speichern|anlegen/i;

async function prepare(page, st) {
	await page.clock.install({ time: new Date(st.clock) });
	if (st.dark) await page.emulateMedia({ colorScheme: 'dark' });
	if (st.w360) await page.setViewportSize({ width: 360, height: 780 });
	let off = false; let fail = false;
	const db = await mockApi(page, { preset: st.preset(), offline: () => off, failWrites: () => fail });
	if (st.newAccount) { await loginOnly(page); await page.waitForTimeout(2500); } else await login(page);
	if (st.live) {
		await page.getByRole('button', { name: /^Starten: |^Nochmal starten: / }).first().click();
		await page.waitForURL(/einheit/);
		await page.waitForTimeout(800);
	}
	if (st.pending) {
		await page.getByRole('button', { name: /^Starten: / }).first().click();
		await page.getByRole('button', { name: /Steuerung öffnen/ }).waitFor();
		fail = true;
		await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
		await page.getByRole('dialog', { name: 'Einheit' }).getByRole('button', { name: 'Einheit beenden' }).click();
		await page.getByRole('dialog', { name: 'Einheit beenden?' }).getByRole('button', { name: 'Ja, beenden' }).click();
		await page.getByRole('heading', { name: 'Einheit abschließen' }).waitFor();
		await page.getByRole('button', { name: 'Speichern', exact: true }).click();
		await page.waitForTimeout(1500);
	}
	if (st.setup) await st.setup(page);
	const snapDb = structuredClone(db);
	const ls = await page.evaluate(() => ({ l: Object.fromEntries(Object.entries(localStorage)), s: Object.fromEntries(Object.entries(sessionStorage)) }));
	const ctl = { setOffline: async (v) => { off = v; fail = v; await page.context().setOffline(v); } };
	if (st.offline) await ctl.setOffline(true);
	const url = st.setup ? new URL(page.url()).pathname + new URL(page.url()).search : st.url;
	async function reset() {
		for (const k of Object.keys(db)) delete db[k];
		Object.assign(db, structuredClone(snapDb));
		if (st.offline) await page.context().setOffline(false);
		await page.evaluate((x) => { localStorage.clear(); sessionStorage.clear(); for (const [k, v] of Object.entries(x.l)) localStorage.setItem(k, v); for (const [k, v] of Object.entries(x.s)) sessionStorage.setItem(k, v); }, ls).catch(() => {});
		await page.goto(url).catch(async () => { await page.goto(url); });
		await page.waitForLoadState('networkidle', { timeout: 4000 }).catch(() => {});
		await page.waitForTimeout(700);
		if (st.offline) { await page.context().setOffline(true); await page.evaluate(() => dispatchEvent(new Event('offline'))); await page.waitForTimeout(300); }
		if (st.open) { await st.open(page); await page.waitForTimeout(600); }
	}
	return { db, reset, url };
}

async function observe(page, root) {
	return page.evaluate((root) => {
		const dl = [...document.querySelectorAll('[role=dialog]')].filter((e) => e.getClientRects().length);
		const r = root ? dl.pop() : document.body;
		return {
			path: location.pathname + location.search, hash: location.hash,
			dialogs: [...document.querySelectorAll('[role=dialog]')].filter((e) => e.getClientRects().length).map((e) => (e.getAttribute('aria-label') || (e.getAttribute('aria-labelledby') && document.getElementById(e.getAttribute('aria-labelledby'))?.textContent) || e.querySelector('h2,[data-slot$=title]')?.textContent || 'Sheet').trim()),
			text: `${document.body.innerText}\n${[...(r || document.body).querySelectorAll('input:not([type=checkbox]):not([type=radio]), textarea, select')].map((i) => `[Wert ${i.getAttribute('aria-label') || i.labels?.[0]?.innerText?.trim() || i.name || i.id}] ${i.value}`).join('\n')}`,
			status: [...document.querySelectorAll('[role=status],[role=alert],[aria-live]')].map((e) => e.innerText.trim()).filter(Boolean).join(' | ').slice(0, 300),
			active: document.activeElement ? `${document.activeElement.tagName.toLowerCase()}:${(document.activeElement.getAttribute('aria-label') || document.activeElement.innerText || '').slice(0, 40)}` : '',
			scrollY: Math.round(scrollY)
		};
	}, root);
}
function diff(a, b) {
	const A = new Set(a.text.split('\n').map((s) => s.trim()).filter(Boolean));
	const B = new Set(b.text.split('\n').map((s) => s.trim()).filter(Boolean));
	const add = [...B].filter((x) => !A.has(x));
	const rem = [...A].filter((x) => !B.has(x));
	return { add: add.slice(0, 6), rem: rem.slice(0, 6), nAdd: add.length, nRem: rem.length };
}

const ONLY = process.env.ELEMENT_ONLY;
for (const st of STATES) {
	const id = `${st.screen}--${st.state}`;
	if (ONLY && !ONLY.split(',').some((o) => id.includes(o))) continue;
	test(id, async ({ page }) => {
		test.setTimeout(2_400_000);
		const project = test.info().project.name;
		const errors = [];
		const result0 = { dialogs: [] };
		page.setDefaultTimeout(8000);
		page.setDefaultNavigationTimeout(15000);
		page.on('dialog', (d) => { result0.dialogs.push(`${d.type()}: ${d.message().slice(0, 120)}`); d.accept().catch(() => {}); });
		page.on('pageerror', (e) => errors.push(`pageerror: ${String(e.message).slice(0, 200)}`));
		page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push(`console: ${m.text().slice(0, 200)}`); });
		let env;
		try { env = await prepare(page, st); } catch (e) { writeFileSync(`${dir()}/${id}.json`, JSON.stringify({ id, error: `Zustand nicht erreichbar: ${String(e.message).split('\n')[0]}` }, null, 1)); return; }
		const { reset } = env;
		try { await reset(); } catch (e) { writeFileSync(`${dir()}/${id}.json`, JSON.stringify({ id, error: `Öffnen nicht möglich: ${String(e.message).split('\n')[0]}` }, null, 1)); await page.screenshot({ path: `${dir()}/${id}--00-fehler.png` }); return; }
		await page.waitForTimeout(500);
		await page.screenshot({ path: `${dir()}/${id}--00-erster-blick.png` });
		if (!st.root) await page.screenshot({ path: `${dir()}/${id}--00-ganz.png`, fullPage: true });
		// alle zugeklappten details öffnen und noch einmal sammeln
		const closed = await page.evaluate(COLLECT, st.root || null);
		const openedDetails = await page.evaluate((root) => { const r = root ? [...document.querySelectorAll(root)].pop() : document; let n = 0; r.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; n++; }); return n; }, st.root || null);
		await page.waitForTimeout(400);
		const inv = await page.evaluate(COLLECT, st.root || null);
		if (openedDetails) { await page.screenshot({ path: `${dir()}/${id}--00-aufgeklappt.png`, fullPage: !st.root }); }
		const closedKeys = new Set(closed.items.map((i) => i.key));
		inv.items.forEach((i) => { i.viaDetails = !closedKeys.has(i.key); });
		const firstViewWords = closed.texts.filter((t) => t.firstView && !t.inDetails && !t.inTabbar).map((t) => t.own).join(' ').split(/[ \t\n\r\u00a0]+/).filter((w) => /^[A-Za-zÄÖÜäöüß„“-]{2,}/.test(w)).length;
		const checks = [...inv.texts.flatMap((t) => checkText(t, id)), ...inv.items.flatMap((i) => checkItem(i, id))];
		const primaries = closed.items.filter((i) => i.primary && i.firstView).map((i) => i.name);
		const result = { nativeDialogs: result0.dialogs, id, screen: st.screen, state: st.state, project, url: env.url, openedDetails, scrollW: inv.scrollW, vw: inv.vw, docH: inv.docH, firstViewWords, primaries, items: inv.items, texts: inv.texts, checks, taps: [], errors };
		const save = () => writeFileSync(`${dir()}/${id}.json`, JSON.stringify(result, null, 1));
		save();
		if (st.noTap || project !== 'iphone12' || process.env.ELEMENT_NOTAP) return;
		// Reihenfolge: Zerstörendes zuletzt
		const order = [...inv.items].sort((a, b) => Number(DESTRUCTIVE.test(a.name)) - Number(DESTRUCTIVE.test(b.name)));
		let nr = 0;
		for (const it of order) {
			nr++;
			const rec = { key: it.key, name: it.name, role: it.role, actions: [] };
			result.taps.push(rec);
			const short = `${String(nr).padStart(2, '0')}-${slug(it.name)}`;
			try {
				await reset();
				if (it.viaDetails) await page.evaluate((root) => { const r = root ? [...document.querySelectorAll(root)].pop() : document; r.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; }); }, st.root || null);
				const again = await page.evaluate(COLLECT, st.root || null);
				const hit = again.items.find((x) => x.key === it.key);
				if (!hit) { rec.status = 'nach Zurücksetzen nicht gefunden'; save(); continue; }
				const loc = page.locator(`[data-inv="${hit.idx}"]`);
				if (hit.disabled) rec.disabled = true;
				const errBefore = errors.length;
				const before = await observe(page, st.root);
				const doClick = async () => { await loc.scrollIntoViewIfNeeded({ timeout: 2000 }).catch(() => {}); try { await loc.click({ timeout: 4000 }); } catch (e) { rec.forced = String(e.message).split('\n').find((l) => /intercept|disabled|not enabled|visible|stable/.test(l))?.trim().slice(0, 160) || 'Klick hing'; if (it.tag === 'input' && it.w < 4) await loc.evaluate((e) => e.closest('label')?.click()); else await loc.click({ force: true, timeout: 3000 }).catch(() => {}); } };
				const textField = it.tag === 'textarea' || (it.tag === 'input' && /^(text|number|search|time|email|tel|password|date|)$/.test(it.type));
				if (textField) {
					const num = /number/.test(it.type) || /decimal|numeric/.test(it.inputmode);
					const vals = it.type === 'time' ? [['gueltig', '18:30'], ['leer', '']] : it.type === 'date' ? [['gueltig', '2026-12-16'], ['leer', '']] : num ? [['gueltig', '3'], ['ungueltig', '9999'], ['komma', '82,5'], ['leer', '']] : /search/.test(it.type) || /such/i.test(it.name) ? [['gueltig', 'Bizeps'], ['ohne-treffer', 'xyzqw'], ['leer', '']] : [['gueltig', 'Rücken Test'], ['lang', 'Oberkörper Push mit wirklich sehr langem Namen für den Test'], ['leer', '']];
					for (const [v, val] of vals) {
						const b0 = await observe(page, st.root);
						await loc.fill(val, { timeout: 4000 }).catch(async () => { await doClick(); await page.keyboard.type(val); });
						await page.keyboard.press('Tab').catch(() => {});
						await page.waitForTimeout(450);
						const a0 = await observe(page, st.root);
						const f = `${id}--${short}-${v}.png`;
						await page.screenshot({ path: `${dir()}/${f}` });
						const val2 = await loc.inputValue({ timeout: 1000 }).catch(() => '?');
						rec.actions.push({ action: `eingeben ${v} „${val}“`, value: val2, ...diff(b0, a0), path: a0.path, dialogs: a0.dialogs, status: a0.status, bild: f });
					}
				} else if (it.tag === 'select') {
					const opts = await loc.locator('option').allInnerTexts();
					for (const o of opts) { const b0 = await observe(page, st.root); await loc.selectOption({ label: o }).catch(() => {}); await page.waitForTimeout(400); const a0 = await observe(page, st.root); const f = `${id}--${short}-${slug(o)}.png`; await page.screenshot({ path: `${dir()}/${f}` }); rec.actions.push({ action: `wählen „${o}“`, ...diff(b0, a0), bild: f }); }
				} else {
					const twice = /switch|checkbox/.test(it.role);
					for (const pass of twice ? ['an', 'aus'] : ['tipp']) {
						const b0 = pass === 'tipp' ? before : await observe(page, st.root);
						const stateBefore = await loc.evaluate((e) => e.getAttribute('aria-checked') ?? e.getAttribute('aria-expanded') ?? (e.checked != null ? String(e.checked) : e.closest('details') ? String(e.closest('details').open) : null)).catch(() => null);
						await doClick();
						await page.waitForTimeout(550);
						const a0 = await observe(page, st.root);
						const stateAfter = await loc.evaluate((e) => e.getAttribute('aria-checked') ?? e.getAttribute('aria-expanded') ?? (e.checked != null ? String(e.checked) : e.closest('details') ? String(e.closest('details').open) : null)).catch(() => null);
						const f = `${id}--${short}${twice ? `-${pass}` : ''}.png`;
						await page.screenshot({ path: `${dir()}/${f}` });
						const d = diff(b0, a0);
						const a = { action: pass, path: a0.path, dialogs: a0.dialogs, status: a0.status, focus: a0.active, stateBefore, stateAfter, scrolled: a0.scrollY !== b0.scrollY || a0.hash !== b0.hash, ...d, bild: f };
						a.reaction = a0.path !== b0.path ? `navigiert nach ${a0.path}${a0.hash}` : JSON.stringify(a0.dialogs) !== JSON.stringify(b0.dialogs) ? `Sheet: ${a0.dialogs.join(', ') || 'zu'}` : stateBefore !== stateAfter ? `Zustand ${stateBefore}→${stateAfter}` : d.nAdd + d.nRem ? `Text geändert (+${d.nAdd}/−${d.nRem})` : a.scrolled ? 'gescrollt/Anker' : a0.status !== b0.status ? `Status: ${a0.status}` : 'keine sichtbare Änderung';
						rec.actions.push(a);
						if (a0.path !== b0.path) {
							await page.goBack().catch(() => {});
							await page.waitForTimeout(700);
							a.back = await page.evaluate(() => location.pathname + location.search).catch(() => '?');
							break;
						}
					}
				}
				rec.status = 'angetippt';
				if (errors.length > errBefore) rec.errors = errors.slice(errBefore);
			} catch (e) {
				rec.status = `Fehler: ${String(e.message).split('\n')[0].slice(0, 200)}`;
				await page.screenshot({ path: `${dir()}/${id}--${short}-fehler.png` }).catch(() => {});
			}
			save();
		}
		save();
	});
}

// ---------- Nachprüfungen einzelner Funde (ELEMENT_EXTRA=1) ----------
if (process.env.ELEMENT_EXTRA) {
	const shot = async (page, name) => { await page.screenshot({ path: `${dir()}/extra--${name}.png` }); };
	test('extra: Kopieren im Plan-Menü', async ({ page }) => {
		await page.clock.install({ time: new Date('2026-12-14T08:00:00Z') });
		const db = await mockApi(page, { preset: stock() });
		await login(page);
		await page.goto('/plan');
		await page.getByRole('button', { name: 'Mehr zu Ganzkörper · Krafttag' }).click();
		await page.getByRole('dialog').getByRole('button', { name: 'Kopieren' }).click();
		for (const ms of [200, 600, 1500]) { await page.waitForTimeout(ms); await shot(page, `kopieren-${ms}`); }
		const toast = await page.locator('.toast, [role=status]').allInnerTexts();
		writeFileSync(`${dir()}/extra--kopieren.txt`, `${JSON.stringify(toast)}\nVorlagen: ${db.templates.length}\n`);
	});
	test('extra: Plan-Check Warum-Knöpfe einzeln', async ({ page }) => {
		await page.clock.install({ time: new Date('2026-12-14T08:00:00Z') });
		await mockApi(page, { preset: stock() });
		await login(page);
		await page.goto('/plan');
		const out = [];
		for (const name of ['Warum: Rumpf an 0 von 2 Tagen', 'Warum: Mittwoch zählt als Bonus', 'Warum: Drücken 4 : Ziehen 8 Sätze']) {
			await page.goto('/plan');
			await page.locator('[data-plancheck] summary').first().click();
			await page.waitForTimeout(800);
			const b = page.getByRole('button', { name });
			await b.scrollIntoViewIfNeeded();
			await b.click({ timeout: 8000 }).catch(async (e) => { out.push(`${name}: Klick hing (${String(e.message).split('\n')[0]})`); await b.dispatchEvent('click'); });
			await page.waitForTimeout(700);
			const t = await page.getByRole('dialog').innerText().catch(() => '(kein Sheet)');
			out.push(`${name}: ${t.replace(/\s+/g, ' ').slice(0, 400)}`);
			await shot(page, `plancheck-${slug(name)}`);
		}
		writeFileSync(`${dir()}/extra--plancheck.txt`, out.join('\n'));
	});
}

