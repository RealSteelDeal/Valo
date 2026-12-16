// Bedienungsprüfung I14 „Textmenge“ (docs/pruefkatalog.md): je Bildschirm und Sheet sichtbarer Text im ersten Blick
// (iPhone 12, über der Tab-Leiste) und auf der ganzen Seite, getrennt nach Fließtext (Sätze) und Daten/Bedienelementen.
// Nur Inventar, kein Test im engeren Sinn. Ausgabe build-stats/bedienung/text/<projekt>/ (je Ansicht .json + .png).
// Start: npx playwright test -c playwright.bedienung.config.js tests/inventar/bedienung-text.spec.js --project=iphone12 --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync } from 'node:fs';
import { mockApi, login, loginOnly, presetRoutines, presetSessions, presetNewAccount, presetDashboard, presetAskPrivacy, startRoutine, endTraining } from '../helpers/mock-api.js';

const OUT = 'build-stats/bedienung/text';
const T0 = new Date('2026-12-14T15:55:00Z'); // Montag, 16:55 in Wien (Plantag 16:00)
const ago = (d, h = 17) => { const t = new Date(T0.getTime() - d * 86400e3); t.setHours(h, 0, 0, 0); return t.toISOString(); };
const day = (d) => new Date(T0.getTime() - d * 86400e3).toISOString().slice(0, 10);

function richPreset() {
	const base = presetRoutines();
	const list = [];
	for (let w = 0; w < 6; w++) {
		const bump = (6 - w) * 2.5;
		list.push({ started: ago(w * 7 + 3), kind: 'kraft', title: 'Ganzkörper · Krafttag', duration_min: 55, shoulder: w % 3, rpe: 7, sets: [
			{ key: 'bp', kg: 60 + bump, reps: 14 }, { key: 'bp', kg: 60 + bump, reps: 13 },
			{ key: 'lz', kg: 35, reps: 12 }, { key: 'br', kg: 40 + bump, reps: 12 }, { key: 'br', kg: 40 + bump, reps: 10 }, { key: 'plk', seconds: 45 }
		], cardio: [{ phase: 'aufwaermen', role: 'warm', device: 'crosstrainer', minutes: 8, level: 6 }, { phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 25, level: 8 }] });
		list.push({ started: ago(w * 7 + 5), kind: 'ausdauer', title: 'Mittwoch · Ausdauer', duration_min: 40, cardio: [{ phase: 'ausdauer', role: 'main', device: 'crosstrainer', minutes: 35 }] });
	}
	return { ...presetRoutines(), ...base, ...presetSessions(list) };
}

const seen = new Set();
const index = [];

// Messung im Browser: Textknoten → nächster Block; Block = Fließtext (Satz) oder Daten/Bedienelement.
function measureInPage({ sheet }) {
	const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
	const dlgs = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter(shown);
	const root = sheet && dlgs.length ? dlgs.at(-1) : document.body;
	const tab = document.querySelector('nav.tabbar');
	let top = 0, fold = tab && shown(tab) ? tab.getBoundingClientRect().top : innerHeight;
	if (root !== document.body) { const r = root.getBoundingClientRect(); top = Math.max(0, r.top); fold = Math.min(innerHeight, r.bottom); }
	const INLINE = /^(inline|contents)$/;
	const blockOf = (el) => { while (el && el !== root && INLINE.test(getComputedStyle(el).display)) el = el.parentElement; return el; };
	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
	const blocks = new Map();
	for (let n = walker.nextNode(); n; n = walker.nextNode()) {
		if (!n.textContent.trim()) continue;
		const p = n.parentElement;
		if (!p || p.closest('script, style, svg, nav.tabbar, .sr-only, [hidden]')) continue;
		if (root === document.body && p.closest('[role="dialog"]')) continue;
		const range = document.createRange();
		range.selectNodeContents(n);
		const rects = [...range.getClientRects()].filter((r) => r.width > 1 && r.height > 1);
		if (!rects.length) continue;
		if (!p.checkVisibility({ contentVisibilityAuto: true, opacityProperty: true, visibilityProperty: true })) continue;
		if (p.closest('details:not([open])') && !p.closest('summary')) continue;
		const first = rects.some((r) => r.bottom > top + 2 && r.top < fold - 2 && r.right > 0 && r.left < innerWidth);
		const b = blockOf(p);
		if (!blocks.has(b)) blocks.set(b, { parts: [], first: false });
		const e = blocks.get(b);
		e.parts.push(n.textContent);
		e.first ||= first;
	}
	const UI = 'button, a, [role="button"], [role="radio"], [role="tab"], [role="switch"], [role="option"], [role="link"], [role="checkbox"], summary, label, select, legend, h1, h2, h3, h4, h5, h6, th, dt, [role="heading"], .dc-title, .tl-card-title';
	const out = [];
	for (const [el, e] of blocks) {
		const text = e.parts.join('').replace(/[\s  ]+/g, ' ').trim();
		if (!text) continue;
		const toks = text.split(' ');
		const words = toks.filter((w) => /\p{L}{2,}/u.test(w)).length;
		const digits = toks.filter((w) => /\d/.test(w)).length;
		const ui = el.closest(UI);
		const heading = el.closest('h1, h2, h3, h4, h5, h6, [role="heading"], .dc-title');
		const sentenceEnd = /[.!?…]["“”)]?$/.test(text) || /[.!?] \p{Lu}/u.test(text);
		const min = ui ? 8 : 4;
		const prose = !heading && digits / toks.length < 0.4 && ((words >= min && sentenceEnd) || words >= (ui ? 12 : 9) || (!ui && words >= 5 && !text.includes('·') && digits / toks.length < 0.25));
		const cls = (typeof el.className === 'string' ? el.className : '').split(' ').filter((c) => c && !c.startsWith('s-svelte') && !c.includes('[') && !/^svelte-/.test(c)).slice(0, 3).join('.');
		const acc = el.closest('details')?.querySelector(':scope > summary')?.textContent.replace(/\s+/g, ' ').trim().slice(0, 40) || '';
		out.push({ text, words, prose, first: e.first, tag: el.tagName.toLowerCase(), cls, ui: ui ? ui.tagName.toLowerCase() : '', acc });
	}
	const infos = [...root.querySelectorAll('.tl-info, [aria-label^="Warum"]')].filter(shown).length;
	const dlgName = root !== document.body ? (root.getAttribute('aria-label') || document.getElementById(root.getAttribute('aria-labelledby') || '-')?.textContent || root.querySelector('[data-slot="sheet-title"], h2')?.textContent || '').trim() : '';
	return { url: location.pathname + location.search + location.hash, fold: Math.round(fold), dialog: dlgName, infos, blocks: out };
}

function summarize(m) {
	const split = (t) => t.split(/(?<=[.!?…])\s+(?=[\p{Lu}„"(\d])/u).filter(Boolean);
	const wc = (t) => t.split(' ').filter((w) => /\p{L}{2,}/u.test(w)).length;
	const S = { first: { prose: 0, data: 0, sent: 0, long: 0 }, full: { prose: 0, data: 0, sent: 0, long: 0 } };
	const sentences = [];
	for (const b of m.blocks) {
		for (const scope of b.first ? ['first', 'full'] : ['full']) {
			if (b.prose) {
				S[scope].prose += b.words;
				for (const s of split(b.text)) { S[scope].sent++; if (wc(s) > 15) S[scope].long++; }
			} else S[scope].data += b.words;
		}
		if (b.prose) for (const s of split(b.text)) sentences.push({ s, w: wc(s), first: b.first, tag: b.tag, cls: b.cls, ui: b.ui, acc: b.acc });
	}
	return { ...S, sentences };
}

async function measure(page, name, { sheet = false, full = !sheet } = {}) {
	const proj = test.info().project.name;
	const dir = `${OUT}/${proj}`;
	mkdirSync(dir, { recursive: true });
	await page.waitForLoadState('networkidle').catch(() => {});
	await page.waitForTimeout(sheet ? 650 : 450);
	const m = await page.evaluate(measureInPage, { sheet });
	const s = summarize(m);
	const file = name.replace(/[^\p{L}\d_-]+/gu, '_').slice(0, 90);
	await page.screenshot({ path: `${dir}/${file}.png` }).catch(() => {});
	if (full) {
		const css = await page.addStyleTag({ content: 'nav.tabbar{position:static!important}' }).catch(() => null);
		await page.screenshot({ path: `${dir}/${file}--ganz.png`, fullPage: true }).catch(() => {});
		await css?.evaluate((e) => e.remove()).catch(() => {});
	}
	const rec = { name, kind: sheet ? 'sheet' : 'seite', ...m, ...s };
	writeFileSync(`${dir}/${file}.json`, JSON.stringify(rec, null, 1));
	index.push({ test: test.info().title, name, file, kind: rec.kind, url: m.url, dialog: m.dialog, infos: m.infos, first: s.first, full: s.full });
	writeFileSync(`${dir}/_index-${test.info().title.replace(/[^\p{L}\d]+/gu, '_')}.json`, JSON.stringify(index.filter((x) => x.test === test.info().title), null, 1));
	return rec;
}

async function openAll(page, scope = 'main') {
	for (let i = 0; i < 40; i++) {
		const s = page.locator(`${scope} details:not([open]) > summary:visible`).first();
		if (!(await s.count())) break;
		await s.click({ timeout: 1500 }).catch(() => {});
		await page.waitForTimeout(120);
	}
}

const SKIP = /abmelden|speichern|^(ja|nein)\b|starten|^start|beenden|übernehmen|senden|herunterladen|export|kopieren|erzeugen|einschalten|ausschalten|verbinden|koppeln|anmelden|registrieren|aufnehmen|hochladen|^[+−-]|mehr$|weniger$|erneut|überspringen|^weiter$|^zurück|verwerfen|^fertig|aktualisieren$|teilen über|bestätigen|^entfernen|^löschen$|endgültig|wiederherstellen|rückgängig|erledigt|pausieren bis|einlösen|tauschen|^zeigen|^verbergen|tab |^nach (oben|unten)|ziehen|sortieren|bild \d|vorheriges|nächstes|filter|^(mo|di|mi|do|fr|sa|so)\b|^kw|^\d/i;
const dialogOpen = (page) => page.locator('[role="dialog"]:visible, [role="alertdialog"]:visible').count();
const dialogName = (page) => page.evaluate(() => { const d = [...document.querySelectorAll('[role="dialog"], [role="alertdialog"]')].filter((e) => e.getClientRects().length).at(-1); return d ? (d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby') || '-')?.textContent || d.querySelector('[data-slot="sheet-title"], h2')?.textContent || '?').trim() : ''; });
async function closeDialogs(page) {
	for (let i = 0; i < 3 && (await dialogOpen(page)); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(450); }
}

// Alle Knöpfe einer Ansicht antippen; öffnet sich ein Sheet, wird es gemessen (je Sheet-Name einmal).
async function crawl(page, key, reopen, { max = 60, scope = 'main', skip = SKIP } = {}) {
	await reopen();
	await openAll(page, scope);
	const url = page.url();
	const names = await page.evaluate((scope) => {
		const vis = (e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden';
		return [...new Set([...document.querySelectorAll(`${scope} button, ${scope} [role="button"]`)]
			.filter((b) => vis(b) && !b.matches('[role=switch],[role=radio],[role=checkbox],[role=tab],[aria-pressed],[disabled],[aria-disabled=true]') && !b.closest('summary,[role=dialog]'))
			.map((b) => (b.getAttribute('aria-label') || b.textContent).replace(/\s+/g, ' ').trim()).filter(Boolean))];
	}, scope);
	const log = [];
	for (const n of names.slice(0, max)) {
		if (skip.test(n)) { log.push({ n, skip: true }); continue; }
		try {
			if (page.url() !== url || (await dialogOpen(page))) { await closeDialogs(page); if (page.url() !== url) { await reopen(); await openAll(page, scope); } }
			const b = page.locator(`${scope} button, ${scope} [role="button"]`).filter({ hasNot: page.locator('summary') });
			const btn = page.getByRole('button', { name: n, exact: true }).first();
			if (!(await btn.isVisible().catch(() => false))) { log.push({ n, hidden: true }); continue; }
			void b;
			await btn.click({ timeout: 2000 });
			await page.waitForTimeout(550);
			if (await dialogOpen(page)) {
				const d = await dialogName(page);
				const k = d.replace(/\d+([.,]\d+)?/g, '#');
				log.push({ n, dialog: d });
				if (!seen.has(k)) { seen.add(k); await measure(page, `Sheet ${d} (aus ${key})`, { sheet: true }); }
				await closeDialogs(page);
			} else if (page.url() !== url) log.push({ n, nav: page.url() });
			else log.push({ n, nothing: true });
		} catch (e) { log.push({ n, err: e.message.split('\n')[0] }); }
	}
	const dir = `${OUT}/${test.info().project.name}`;
	writeFileSync(`${dir}/_crawl-${key.replace(/[^\p{L}\d]+/gu, '_')}.json`, JSON.stringify(log, null, 1));
}

async function begin(page, preset = richPreset(), { doLogin = true, body = true } = {}) {
	page.setDefaultTimeout(8000);
	await page.clock.install({ time: T0 });
	const db = await mockApi(page, { preset });
	if (body) db.user.body_log = Array.from({ length: 30 }, (_, i) => ({ date: day(60 - 2 * i), kg: Math.round((92 - 0.12 * i) * 10) / 10, ...(i % 5 === 0 ? { waist: 100 - i / 5 } : {}) }));
	if (doLogin) await login(page);
	return db;
}

const go = (page, r) => async () => { await page.goto(r); await page.waitForLoadState('networkidle').catch(() => {}); await page.waitForTimeout(300); };

async function pageSet(page, routes) {
	for (const [name, r, opts = {}] of routes) {
		try {
			await go(page, r)();
			await measure(page, name);
			if (opts.open !== false) {
				await openAll(page);
				await measure(page, `${name} – alles aufgeklappt`, { full: false });
			}
			if (opts.crawl !== false) await crawl(page, name, go(page, r), opts);
		} catch (e) { console.log(`skip ${name}:`, e.message.split('\n')[0]); }
	}
}

test.describe.configure({ mode: 'parallel' });

test('abgemeldet', async ({ page }) => {
	await begin(page, {}, { doLogin: false, body: false });
	await go(page, '/')();
	await measure(page, 'Anmelden');
	await crawl(page, 'Anmelden', go(page, '/'), { skip: /^anmelden$|registrieren/i });
	await page.fill('input[type=email]', 'test@example.at');
	await page.fill('input[type=password]', 'falsch');
	await page.click('button:text-is("Anmelden")');
	await measure(page, 'Anmelden – Fehler');
	await go(page, '/registrieren')();
	await measure(page, 'Registrieren – Code');
	await go(page, '/datenschutz')();
	await measure(page, 'Datenschutz (abgemeldet)', { full: false });
});

test('Registrieren mit Code', async ({ page }) => {
	const inDays = (n) => new Date(T0.getTime() + n * 86400000).toISOString();
	const db = await begin(page, { regCodes: [{ code: '7KQ4M2XD', inviter: 'Lena', expires: inDays(10) }] }, { doLogin: false, body: false });
	db.about = { ...db.about, operator_ok: true };
	await page.goto('/registrieren#code=7kq4-m2xd');
	await page.locator('main.reg[data-step=form]').waitFor().catch(() => {});
	await measure(page, 'Registrieren – Formular');
});

test('Onboarding', async ({ page }) => {
	await begin(page, presetNewAccount(), { doLogin: false, body: false });
	await loginOnly(page);
	await page.waitForURL(/willkommen/);
	await measure(page, 'Willkommen 0');
	const primary = page.locator('.ob-bar button.primary');
	for (let i = 1; i <= 10; i++) {
		const step = await page.locator('main.ob').getAttribute('data-step').catch(() => null);
		if (!step || step === 'fertig') break;
		if (step === 'gesundheit') {
			await page.getByRole('button', { name: 'Hinzufügen' }).click().catch(() => {});
			await page.waitForTimeout(600);
			if (await dialogOpen(page)) { await measure(page, `Sheet ${await dialogName(page)} (Onboarding)`, { sheet: true }); seen.add('Einschränkung'); await closeDialogs(page); }
		}
		if (step === 'ueber') { await primary.click(); await page.waitForTimeout(300); }
		await measure(page, `Willkommen ${i} ${step}`);
		await primary.click().catch(() => {});
		await page.waitForTimeout(900);
		if (step === 'plan') await page.waitForTimeout(800);
	}
	await measure(page, 'Willkommen fertig');
});

test('Einwilligung', async ({ browser }) => {
	for (const [name, preset] of [['Pflicht', presetDashboard()], ['Angebot', presetAskPrivacy(richPreset())]]) {
		const ctx = await browser.newContext({ ...test.info().project.use });
		const page = await ctx.newPage();
		await page.clock.install({ time: T0 });
		await mockApi(page, { preset });
		await loginOnly(page);
		await page.waitForTimeout(2500);
		if (!/einwilligung/.test(page.url())) await page.goto('/einwilligung?erneut');
		await page.waitForTimeout(1000);
		await measure(page, `Einwilligung ${name}`);
		await ctx.close();
	}
});

test('leere Seiten (neues Konto mit Standardplan)', async ({ page }) => {
	await begin(page, presetNewAccount({ standard: true }), { body: false });
	await pageSet(page, [['Start leer', '/', { crawl: false }], ['Verlauf leer', '/verlauf', { crawl: false }], ['Einheiten leer', '/einheiten', { crawl: false }],
		['Plan leer', '/plan', { crawl: false }], ['Körper leer', '/koerper', { crawl: false }], ['Fotos leer', '/koerper/fotos', { crawl: false }], ['Einstellungen neu', '/einstellungen', { crawl: false }]]);
});

test('Start', async ({ page }) => {
	test.setTimeout(600_000);
	await begin(page);
	await pageSet(page, [['Start', '/']]);
});

test('Start Ruhetag', async ({ page }) => {
	page.setDefaultTimeout(8000);
	await page.clock.install({ time: new Date(T0.getTime() + 86400e3) });
	await mockApi(page, { preset: richPreset() });
	await login(page);
	await go(page, '/')();
	await measure(page, 'Start Ruhetag');
	await crawl(page, 'Start Ruhetag', go(page, '/'));
});

test('Verlauf', async ({ page }) => {
	test.setTimeout(600_000);
	await begin(page);
	await pageSet(page, [['Verlauf Überblick', '/verlauf'], ['Verlauf Übungen', '/verlauf?tab=uebung&u=bp', { max: 20 }], ['Verlauf Schulter', '/verlauf?tab=schulter', { max: 20 }],
		['Verlauf Ausdauer', '/verlauf?tab=ausdauer', { max: 20 }], ['Verlauf Einheiten', '/verlauf?tab=einheiten', { crawl: false }]]);
	for (const [label, re] of [['Meilensteine', /^Meilensteine/], ['Serie', /^Serie/]]) {
		await go(page, '/verlauf')();
		const b = page.getByRole('button', { name: re }).first();
		if (await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(600); if (await dialogOpen(page)) await measure(page, `Sheet ${await dialogName(page)} (Verlauf ${label})`, { sheet: true }); await closeDialogs(page); }
		else console.log('kein', label);
	}
});

test('Einheiten und Bearbeiten', async ({ page }) => {
	test.setTimeout(600_000);
	await begin(page);
	await pageSet(page, [['Einheiten', '/einheiten', { crawl: false }], ['Einheit ansehen', '/einheiten/bearbeiten?id=ps0']]);
	await go(page, '/einheiten/bearbeiten?id=ps0')();
	await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click().catch(() => {});
	await page.waitForTimeout(600);
	await measure(page, 'Einheit bearbeiten');
	await crawl(page, 'Einheit bearbeiten', async () => { await go(page, '/einheiten/bearbeiten?id=ps0')(); await page.getByRole('button', { name: 'Bearbeiten', exact: true }).click().catch(() => {}); await page.waitForTimeout(500); }, { skip: new RegExp(SKIP.source.replace('|^löschen$', ''), 'i') });
});

test('Plan', async ({ page }) => {
	test.setTimeout(600_000);
	await begin(page);
	await pageSet(page, [['Plan', '/plan'], ['Routine bearbeiten', '/plan/routine?id=own_gk', { max: 40 }], ['Übungen', '/plan/uebungen', { max: 8 }], ['Plan aktualisieren', '/plan/aktualisieren', { max: 30 }]]);
	await go(page, '/plan/routine?id=own_gk')();
	const add = page.getByRole('button', { name: /Übungen hinzufügen/ }).first();
	if (await add.isVisible().catch(() => false)) { await add.click(); await page.waitForTimeout(600); await measure(page, `Sheet ${await dialogName(page)} (Routine)`, { sheet: true }); }
});

test('Körper', async ({ page }) => {
	test.setTimeout(600_000);
	await begin(page);
	await pageSet(page, [['Körper', '/koerper'], ['Aktivität eintragen', '/koerper/aktivitaet', { max: 20 }], ['Fotos', '/koerper/fotos', { max: 20 }]]);
	for (const re of [/^Messwert hinzufügen/, /Eintrag bearbeiten/, /^Körperfett, Umfänge/]) {
		await go(page, '/koerper')(); await openAll(page);
		const b = page.getByRole('button', { name: re }).first();
		if (await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(700); if (await dialogOpen(page)) await measure(page, `Sheet ${await dialogName(page)} (Körper)`, { sheet: true }); else await measure(page, `Körper nach ${re.source}`); await closeDialogs(page); }
	}
});

test('Einstellungen', async ({ page }) => {
	test.setTimeout(600_000);
	await begin(page);
	await pageSet(page, [['Einstellungen', '/einstellungen', { max: 80 }], ['Trainingsprofil', '/einstellungen/training', { max: 60 }], ['Verschlüsselung', '/einstellungen/sicherheit']]);
});

test('Rest', async ({ page }) => {
	test.setTimeout(600_000);
	await begin(page);
	await pageSet(page, [['Über die App', '/ueber', { open: false }], ['Lizenzen', '/ueber/lizenzen', { crawl: false, open: false }], ['Datenschutz', '/datenschutz', { crawl: false }],
		['Bildnachweise', '/einstellungen/bildnachweise', { crawl: false, open: false }], ['Auswertung (alt)', '/auswertung', { crawl: false }]]);
	await go(page, '/')();
	await page.getByRole('button', { name: 'Fehler oder Idee melden' }).first().click().catch(() => {});
	await page.waitForTimeout(600);
	if (await dialogOpen(page)) await measure(page, `Sheet ${await dialogName(page)} (überall)`, { sheet: true });
});

test('Einheit', async ({ page }) => {
	test.setTimeout(600_000);
	await begin(page);
	await startRoutine(page);
	await page.waitForURL(/einheit/);
	await measure(page, 'Einheit Schritt 1');
	await go(page, '/')();
	await measure(page, 'Start mit laufender Einheit');
	await page.goto('/einheit'); await page.waitForTimeout(600);
	const here = async () => { await page.goto('/einheit'); await page.waitForTimeout(600); };
	await crawl(page, 'Einheit Schritt 1', here, { scope: 'body', skip: new RegExp(SKIP.source + '|^Satz \\d|^Aufw', 'i'), max: 50 });
	const ovBtn = () => page.getByRole('button', { name: /Übersicht/ }).first();
	await ovBtn().click();
	await page.waitForTimeout(600);
	await measure(page, 'Sheet Übersicht (Einheit)', { sheet: true });
	const rows = await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow').count();
	await closeDialogs(page);
	for (let i = 1; i < rows; i++) {
		await ovBtn().click();
		await page.waitForTimeout(500);
		await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow').nth(i).click().catch(() => {});
		await page.waitForTimeout(800);
		await closeDialogs(page);
		const title = (await page.locator('section.step').first().innerText().catch(() => '')).split('\n').filter(Boolean).slice(0, 2).join(' ').slice(0, 40);
		await measure(page, `Einheit Schritt ${i + 1} ${title}`, { full: false });
		const step = i;
		await crawl(page, `Einheit Schritt ${i + 1}`, async () => { await page.goto('/einheit'); await page.waitForTimeout(600); await ovBtn().click(); await page.waitForTimeout(400); await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow').nth(step).click().catch(() => {}); await page.waitForTimeout(600); await closeDialogs(page); }, { scope: 'body', skip: new RegExp(SKIP.source + '|^Satz \\d|^Aufw|übersicht|steuerung|melden', 'i'), max: 30 });
	}
	await page.goto('/einheit');
	await page.waitForTimeout(600);
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.waitForTimeout(600);
	await measure(page, 'Sheet Steuerung (Einheit)', { sheet: true });
	await closeDialogs(page);
	for (const action of [null, /^Verlauf und Notiz/, /^Scheiben/, /^Hilfe zur Übung/]) {
		await page.goto('/einheit'); await page.waitForTimeout(600);
		await ovBtn().click(); await page.waitForTimeout(400);
		await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow', { hasText: 'Beinpresse' }).first().click().catch(() => {});
		await page.waitForTimeout(700); await closeDialogs(page);
		await page.getByRole('button', { name: 'Mehr zu Beinpresse' }).first().click().catch(() => {});
		await page.waitForTimeout(600);
		if (action) { await page.getByRole('dialog', { name: 'Beinpresse' }).getByRole('button', { name: action }).first().click().catch(() => {}); await page.waitForTimeout(800); }
		if (await dialogOpen(page)) await measure(page, `Sheet ${await dialogName(page)} (Einheit ${action ? action.source : 'Menü'})`, { sheet: true });
		await closeDialogs(page);
	}
	for (const [btn, label] of [['Alternative für Beinpresse', 'Alternative'], ['Pulsgurt koppeln', 'Pulsgurt']]) {
		await page.goto('/einheit'); await page.waitForTimeout(600);
		const b = page.getByRole('button', { name: btn }).first();
		if (await b.isVisible().catch(() => false)) { await b.click(); await page.waitForTimeout(700); if (await dialogOpen(page)) await measure(page, `Sheet ${await dialogName(page)} (Einheit ${label})`, { sheet: true }); await closeDialogs(page); }
		else console.log('kein', label);
	}
	// Satz erfassen → Pause; danach Satz-Sheet
	await page.goto('/einheit');
	await page.waitForTimeout(600);
	const ov = page.getByRole('button', { name: /Übersicht/ }).first();
	await ov.click().catch(() => {});
	await page.waitForTimeout(500);
	await page.getByRole('dialog', { name: 'Übersicht' }).locator('.ovrow', { hasText: 'Beinpresse' }).first().click().catch(() => {});
	await page.waitForTimeout(700);
	await page.locator('.set.next').first().click().catch(() => {});
	await page.waitForTimeout(800);
	await measure(page, 'Einheit Pause nach Satz', { full: false });
	await page.locator('.set').first().click().catch(() => {});
	await page.waitForTimeout(600);
	if (await dialogOpen(page)) { await measure(page, `Sheet ${await dialogName(page)} (Einheit)`, { sheet: true }); await closeDialogs(page); }
	const plus = page.getByRole('button', { name: /^Aufwärm- oder Drop-Satz zu/ }).first();
	if (await plus.isVisible().catch(() => false)) { await plus.click(); await page.waitForTimeout(600); if (await dialogOpen(page)) { await measure(page, `Sheet ${await dialogName(page)} (Einheit)`, { sheet: true }); await closeDialogs(page); } }
	await page.getByRole('button', { name: /Steuerung öffnen/ }).click();
	await page.getByRole('dialog', { name: 'Einheit' }).getByRole('button', { name: 'Einheit beenden' }).click();
	await page.waitForTimeout(600);
	await measure(page, 'Sheet Einheit beenden? (Einheit)', { sheet: true });
	await closeDialogs(page);
	await endTraining(page);
	await measure(page, 'Abschluss');
	await openAll(page);
	await measure(page, 'Abschluss – alles aufgeklappt', { full: false });
	await page.getByRole('button', { name: 'Einheit speichern' }).click();
	await page.getByRole('heading', { name: 'Einheit gespeichert' }).waitFor();
	await measure(page, 'Einheit gespeichert');
	await page.getByRole('button', { name: 'Teilen' }).first().click().catch(() => {});
	await page.waitForTimeout(600);
	if (await dialogOpen(page)) await measure(page, `Sheet ${await dialogName(page)} (Zusammenfassung)`, { sheet: true });
});
