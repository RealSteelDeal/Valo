// Element-Inventar (docs/pruefkatalog.md, Methode element-inventar-auftrag.md), Bereich Einstellungen und Konto:
// je Bildschirm und Zustand jedes Element sammeln, jedes bedienbare Element antippen (Bild nach jedem Tipp), Texte
// maschinell gegen Katalog-Regeln vorprüfen. Nur Prüfung, kein Teil von test:e2e.
// Start: npx playwright test -c playwright.element.config.js tests/inventar/element-einstellungen-konto.spec.js --project=iphone12 --reporter=line
import { test } from '@playwright/test';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { mockApi, presetRoutines, presetNewAccount, presetDashboard } from '../helpers/mock-api.js';
import { POLICY_VERSION } from '../../src/lib/consent.js';
import { openSetting } from '../helpers/settings.js';
import { SETTINGS_PAGES } from '../../src/lib/settingsRoutes.js';

const ROOT = 'build-stats/element/einstellungen-konto';
const VEC = JSON.parse(readFileSync(new URL('../fixtures/vault-vectors.json', import.meta.url), 'utf8'));
const VAULT = readFileSync(new URL('../../src/lib/vault.js', import.meta.url), 'utf8');
const blobOf = (f) => VEC.fields.find((x) => x.field === f).blob;
const CONSENT_OK = [{ kind: 'a', given: true, text: 'a1', policy: POLICY_VERSION, source: 'onboarding', at: '2026-12-01T10:00:00Z' }, { kind: 'b', given: true, text: 'b1', policy: POLICY_VERSION, source: 'onboarding', at: '2026-12-01T10:00:00Z' }];
test.describe.configure({ mode: 'parallel' });
test.use({ actionTimeout: 8000, navigationTimeout: 20000 });

const slug = (s) => String(s || 'x').normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 28) || 'x';

// ---------- Sammeln im Browser ----------
function collectInBrowser({ scope, excludeTabbar }) {
	const SEL = 'button, a[href], input:not([type=hidden]), select, textarea, [role=button], [role=radio], [role=tab], [role=switch], [role=checkbox], [role=slider], [role=link], summary, [tabindex]:not([tabindex="-1"])';
	const dialogs = [...document.querySelectorAll('[role=dialog], [role=alertdialog], dialog[open]')].filter((d) => d.checkVisibility?.() && d.getBoundingClientRect().height > 0);
	const root = scope === 'dialog' ? dialogs.at(-1) || document.body : document.querySelector(scope) || document.body;
	const bar = document.querySelector('nav.tabbar');
	const barTop = bar && getComputedStyle(bar).position === 'fixed' && bar.getBoundingClientRect().top > innerHeight / 2 ? bar.getBoundingClientRect().top : innerHeight;
	const vis = (el) => { const r = el.getBoundingClientRect(); return el.checkVisibility?.({ visibilityProperty: true }) !== false && r.width > 0 && r.height > 0; };
	const cv = document.createElement('canvas'); cv.width = cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true }); const cache = new Map();
	const rgb = (c) => { if (cache.has(c)) return cache.get(c); cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; const v = [d[0], d[1], d[2], d[3] / 255]; cache.set(c, v); return v; };
	const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
	const bgOf = (el) => { for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if ((c[3] ?? 1) > 0.9) return c; } return rgb(getComputedStyle(document.body).backgroundColor); };
	const contrast = (el) => { const cs = getComputedStyle(el); const a = lum(rgb(cs.color)); const b = lum(bgOf(el)); return Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 10) / 10; };
	const absTop = (r) => Math.round(r.top + scrollY);
	const inScope = (el) => scope === 'dialog' ? root.contains(el) : !dialogs.some((d) => d.contains(el)) && root.contains(el);
	document.querySelectorAll('[data-inv]').forEach((e) => e.removeAttribute('data-inv'));
	const seen = new Map();
	const els = [];
	for (const el of document.querySelectorAll(SEL)) {
		if (!inScope(el)) continue;
		if (excludeTabbar && bar?.contains(el)) continue;
		let target = el;
		let r = el.getBoundingClientRect();
		if ((r.width < 4 || r.height < 4 || !vis(el)) && el.closest('label') && vis(el.closest('label'))) { target = el.closest('label'); r = target.getBoundingClientRect(); }
		else if (!vis(el)) continue;
		if (el.closest('details:not([open])') && el.tagName !== 'SUMMARY') continue;
		if (els.some((x) => x.node === el)) continue;
		const text = (el.innerText || el.value || '').replace(/\s+/g, ' ').trim().slice(0, 80);
		const labelText = el.labels?.[0]?.innerText?.replace(/\s+/g, ' ').trim().slice(0, 80) || '';
		const aria = el.getAttribute('aria-label') || '';
		const role = el.getAttribute('role') || ({ A: 'link', BUTTON: 'button', SUMMARY: 'summary', SELECT: 'select', TEXTAREA: 'textarea' }[el.tagName] || (el.tagName === 'INPUT' ? `input:${el.type}` : el.tagName.toLowerCase()));
		const name = aria || text || labelText || el.placeholder || el.getAttribute('title') || '';
		const k0 = `${role}|${name.slice(0, 50)}`;
		const n = seen.get(k0) || 0; seen.set(k0, n + 1);
		const cs = getComputedStyle(el);
		const id = els.length;
		target.setAttribute('data-inv', String(id));
		els.push({ node: el, id, key: `${k0}#${n}`, role, tag: el.tagName.toLowerCase(), type: el.type || '', text, labelText, aria, name, href: el.getAttribute('href') || '', target: el.getAttribute('target') || '', w: Math.round(r.width), h: Math.round(r.height), y: absTop(r), first: absTop(r) + r.height <= barTop && r.top + scrollY >= 0, disabled: !!(el.disabled || el.getAttribute('aria-disabled') === 'true'), inputmode: el.getAttribute('inputmode') || '', fs: parseFloat(cs.fontSize), checked: el.getAttribute('aria-checked') || el.getAttribute('aria-pressed') || (el.checked ? 'true' : ''), expanded: el.getAttribute('aria-expanded') || (el.tagName === 'SUMMARY' ? String(!!el.parentElement?.open) : ''), contrast: contrast(el), primary: el.classList.contains('primary') });
	}
	// Texte: Elemente mit eigenem Textknoten
	const TSEL = 'p, h1, h2, h3, h4, h5, li, label, small, span, dt, dd, legend, figcaption, th, td, strong, b, em, a, button, summary, div, output, code';
	const texts = [];
	const tseen = new Set();
	for (const el of root.querySelectorAll(TSEL)) {
		if (!inScope(el) || (excludeTabbar && bar?.contains(el))) continue;
		const own = [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('').replace(/\s+/g, ' ').trim();
		if (!own || own.length < 2 || !vis(el)) continue;
		if (el.closest('details:not([open])') && !el.closest('summary')) continue;
		const t = el.innerText.replace(/\s+/g, ' ').trim();
		if (!t || tseen.has(t)) continue;
		tseen.add(t);
		const r = el.getBoundingClientRect();
		const cs = getComputedStyle(el);
		const raw = el.textContent.replace(/\s+/g, (m) => (m.includes(' ') ? ' ' : ' ')).trim();
		texts.push({ tag: el.tagName.toLowerCase(), text: t, raw: raw.slice(0, 400), fs: parseFloat(cs.fontSize), fw: cs.fontWeight, tt: cs.textTransform, y: absTop(r), first: absTop(r) + Math.min(r.height, 20) <= barTop && r.top + scrollY >= 0, contrast: contrast(el), interactive: !!el.closest('button, a, summary, label') });
	}
	const heads = [...root.querySelectorAll('h1, h2, h3, h4')].filter((h) => inScope(h) && vis(h)).map((h) => `${h.tagName}:${h.innerText.trim().slice(0, 40)}`);
	return { url: location.pathname + location.hash, scrollW: document.documentElement.scrollWidth, vw: innerWidth, vh: innerHeight, barTop: Math.round(barTop), heads, els: els.map(({ node: _n, ...e }) => e), texts };
}

// ---------- Prüfregeln (maschinell, Vorprüfung) ----------
const RULES = [
	['B2', /Hier kannst du|Diese Seite zeigt|Hier erscheinen|\beinfach\b|optimal|individuell|eventuell|in der Regel|^Hinweis:|nicht nur\b.*\bsondern|nahtlos|mühelos|Entdecke/i],
	['B6', /Krafttag|Wochenziel|Rahmen ändern|Benachrichtigung|Trainingsplan|Zone 2|Weiteres Cardio|Aktivitäten außerhalb|Gerät frei|\bUpload|\bBug\b|Setzung|Gestaltungsentscheidung|Training (starten|beenden|fortsetzen)|Datum und Uhrzeit|\boffline\b|Auswertung/i],
	['B5', /\S\s?→\s?\S/],
	['B7-datum', /(^|[^\d.])0\d\.\d{1,2}\.|\b\d{1,2}\.0\d\./],
	['B8', /Hat nicht geklappt\.?$|später erneut|Error|failed|undefined|null|NaN|\[object/i]
];
function textFindings(t) {
	const out = [];
	for (const [id, re] of RULES) if (re.test(t.text)) out.push(id);
	if (/\d (kg|min|s|km|cm|h|%|kcal|km\/h|Tage|Jahre|Wochen)\b/.test(t.raw)) out.push('B7-nbsp');
	if (/z\. B\./.test(t.raw)) out.push('B7-zB');
	if (t.fs < 12) out.push('D2-<12px');
	const big = t.fs >= 24 || (t.fs >= 18.6 && Number(t.fw) >= 700);
	if (t.contrast < (big ? 3 : 4.5)) out.push(`G3-kontrast-${t.contrast}`);
	const longest = Math.max(0, ...t.text.split(/(?<=[.!?])\s+/).map((s) => s.split(/\s+/).length));
	if (longest > (t.first ? 15 : 25)) out.push(`B4-${longest}w`);
	if ((t.text.match(/ · /g) || []).length >= 3 && t.text.split(/\s+/).length > 8) out.push('B5-kette');
	if (t.tt === 'uppercase' && !t.interactive) out.push('B11-versal');
	return out;
}
function elFindings(e) {
	const out = [];
	if ((e.w < 44 || e.h < 44) && !e.disabled) out.push(`E1-${e.w}x${e.h}`);
	const vis = (e.text || e.labelText).replace(/\s+/g, ' ').trim();
	if (e.aria && vis && !e.aria.toLowerCase().startsWith(vis.toLowerCase().slice(0, Math.min(vis.length, 20)))) out.push('G1');
	if (/^(input|textarea|select)/.test(e.role) && !/checkbox|radio/.test(e.type) && e.fs < 16) out.push(`E5-${e.fs}px`);
	if (!e.name) out.push('G-ohne-name');
	if (e.contrast < 3 && !e.disabled) out.push(`G3-${e.contrast}`);
	return out;
}

// ---------- Inventar mit Antippen ----------
class Inv {
	constructor(page, screen, state, opts = {}) {
		Object.assign(this, { page, screen, state, opts, rows: [], nr: 0 });
		this.dir = `${ROOT}/${test.info().project.name}`;
		mkdirSync(this.dir, { recursive: true });
		this.popups = [];
		this.downloads = [];
		page.on('download', (d) => this.downloads.push(d.suggestedFilename()));
		page.context().on('page', async (p) => { this.popups.push(p.url()); await p.close().catch(() => {}); });
	}
	file(name) { return `${this.screen}--${this.state}--${String(this.nr).padStart(3, '0')}-${slug(name)}.png`; }
	async shot(name, full = false) {
		const f = this.file(name);
		await this.page.screenshot({ path: `${this.dir}/${f}`, fullPage: full }).catch(() => {});
		return f;
	}
	async collect(scope = this.opts.scope || 'main') { return this.page.evaluate(collectInBrowser, { scope, excludeTabbar: scope !== 'body' }); }
	async sig() {
		return this.page.evaluate(() => ({
			url: location.pathname + location.hash,
			dialogs: [...document.querySelectorAll('[role=dialog], [role=alertdialog]')].filter((d) => d.checkVisibility?.()).map((d) => d.getAttribute('aria-label') || document.getElementById(d.getAttribute('aria-labelledby') || '')?.innerText || d.querySelector('h1,h2,h3')?.innerText || 'Dialog'),
			open: [...document.querySelectorAll('details[open]')].map((d) => d.id || d.querySelector('summary')?.innerText.slice(0, 20)),
			status: [...document.querySelectorAll('[role=alert], [role=status], .perr, [aria-invalid=true]')].filter((d) => d.checkVisibility?.()).map((d) => (d.innerText || d.getAttribute('aria-label') || d.tagName).trim().slice(0, 120)).filter(Boolean),
			step: document.querySelector('[data-step]')?.getAttribute('data-step') || '',
			text: document.body.innerText.split('\n').map((s) => s.trim()).filter(Boolean),
			focus: document.activeElement ? `${document.activeElement.tagName.toLowerCase()}:${(document.activeElement.getAttribute('aria-label') || document.activeElement.innerText || '').slice(0, 30)}` : ''
		}));
	}
	diff(a, b) {
		const r = [];
		if (a.url !== b.url) r.push(`URL → ${b.url}`);
		if (a.step !== b.step) r.push(`Schritt → ${b.step}`);
		const nd = b.dialogs.filter((d) => !a.dialogs.includes(d));
		if (nd.length) r.push(`Sheet „${nd.join('“, „').replace(/\s+/g, ' ').slice(0, 60)}“`);
		if (a.dialogs.length && !b.dialogs.length) r.push('Sheet zu');
		const op = b.open.filter((d) => !a.open.includes(d)); const cl = a.open.filter((d) => !b.open.includes(d));
		if (op.length) r.push(`auf: ${op.join(', ')}`);
		if (cl.length) r.push(`zu: ${cl.join(', ')}`);
		const ns = b.status.filter((d) => !a.status.includes(d));
		if (ns.length) r.push(`Meldung: ${ns.join(' | ')}`);
		const set = new Set(a.text);
		const nt = b.text.filter((t) => !set.has(t)).slice(0, 4);
		if (nt.length && !nd.length) r.push(`neu: ${nt.map((t) => t.slice(0, 50)).join(' / ')}`);
		return r.join('; ') || 'keine sichtbare Änderung';
	}
	async find(cur, key) { const e = cur.els.find((x) => x.key === key); return e ? { e, loc: this.page.locator(`[data-inv="${e.id}"]`) } : null; }
	async act(e, loc) {
		const p = this.page;
		if (/^input:(text|email|password|number|tel|search|url|date|time)|^textarea/.test(e.role) || (e.role.startsWith('input:') && !/checkbox|radio|range|button|submit|file/.test(e.type))) {
			const num = /numeric|decimal/.test(e.inputmode) || e.type === 'number';
			const [bad, good] = e.type === 'email' ? ['kein-at', 'test@example.at'] : e.type === 'password' ? ['x', 'neues-passwort-1'] : num ? ['9999', '80'] : e.type === 'date' ? ['', '2026-12-10'] : e.type === 'time' ? ['', '17:30'] : ['', 'Test'];
			const msgs = [];
			for (const [label, v] of [['ungueltig', bad], ['leer', ''], ['gueltig', good]]) {
				await loc.fill(v).catch(() => {});
				await p.keyboard.press('Tab').catch(() => {});
				await p.waitForTimeout(250);
				const st = await this.sig();
				msgs.push(`${label} „${v}“: ${st.status.join(' | ') || '–'}`);
				if (label !== 'leer') await this.shot(`${e.name}-${label}`);
			}
			return { kind: 'feld', note: msgs.join(' · ') };
		}
		if (e.role === 'select') {
			const opts = await loc.locator('option').allInnerTexts();
			const vals = await loc.locator('option').evaluateAll((o) => o.map((x) => x.value));
			for (const v of vals.slice(0, 6)) await loc.selectOption(v).catch(() => {});
			return { kind: 'auswahl', note: `Optionen: ${opts.join(' | ').slice(0, 200)}` };
		}
		if (e.tag === 'input' && e.type === 'file') return { kind: 'datei', note: 'Dateiwahl nicht ausgelöst (Systemdialog)' };
		await loc.click({ timeout: 4000, force: e.disabled ? false : undefined }).catch(async (err) => { if (!e.disabled) await loc.click({ timeout: 2000, force: true }).catch(() => {}); return err; });
		return { kind: 'tipp' };
	}
	async cleanup(after) {
		const p = this.page;
		if (after.dialogs.length) {
			await p.keyboard.press('Escape');
			await p.waitForTimeout(800);
			const s = await this.sig();
			if (s.dialogs.length < after.dialogs.length) return 'Escape schließt';
			const close = p.locator('[role=dialog]').last().getByRole('button', { name: /Schließen|Abbrechen|Zurück/ });
			if (await close.count()) { await close.first().click().catch(() => {}); return 'Schließen-Knopf'; }
			return 'Sheet bleibt offen';
		}
		return '';
	}
	async run(setup, { skip = () => false, max = 400, label = '' } = {}) {
		if (process.env.EK_ONLY) return this.only(setup, label);
		await setup();
		await this.page.waitForTimeout(400);
		const base = await this.collect();
		this.nr = 0;
		const overview = { first: await this.shot('erster-blick'), full: await this.shot('ganz', true) };
		// zweites Bild dunkel
		await this.page.evaluate(() => document.documentElement.setAttribute('data-mode', 'dark'));
		await this.page.waitForTimeout(150);
		overview.dark = `${this.screen}--${this.state}--000-dunkel.png`;
		await this.page.screenshot({ path: `${this.dir}/${overview.dark}`, fullPage: true }).catch(() => {});
		await this.page.evaluate(() => document.documentElement.removeAttribute('data-mode'));
		// 360 px
		const vp = this.page.viewportSize();
		await this.page.setViewportSize({ width: 360, height: vp.height });
		await this.page.waitForTimeout(200);
		const w360 = await this.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, over: [...document.querySelectorAll('main *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1 && e.checkVisibility?.()).slice(0, 5).map((e) => `${e.tagName}.${e.className}`.slice(0, 60)) }));
		overview.w360 = `${this.screen}--${this.state}--000-360.png`;
		await this.page.screenshot({ path: `${this.dir}/${overview.w360}`, fullPage: true }).catch(() => {});
		await this.page.setViewportSize(vp);
		const firstWords = base.texts.filter((t) => t.first && !t.interactive).map((t) => t.text).join(' ').split(/\s+/).filter((w) => /[A-Za-zÄÖÜäöüß]{2,}/.test(w)).length;
		const rows = [];
		let needSetup = true;
		let cur;
		for (const e of base.els.slice(0, max)) {
			this.nr++;
			const row = { nr: this.nr, key: e.key, role: e.role, name: e.name, text: e.text, aria: e.aria, w: e.w, h: e.h, first: e.first, disabled: e.disabled, href: e.href, checks: elFindings(e) };
			if (skip(e)) { row.result = 'ausgelassen (Absicht)'; rows.push(row); continue; }
			if (e.disabled) { row.result = 'gesperrt'; rows.push(row); row.bild = await this.shot(`${e.name}-gesperrt`).catch(() => ''); continue; }
			try {
				if (needSetup) { await setup(); await this.page.waitForTimeout(250); }
				cur = await this.collect();
				let f = await this.find(cur, e.key);
				if (!f) { await setup(); await this.page.waitForTimeout(300); cur = await this.collect(); f = await this.find(cur, e.key); }
				if (!f) { row.result = 'nicht mehr gefunden'; rows.push(row); needSetup = true; continue; }
				await f.loc.scrollIntoViewIfNeeded().catch(() => {});
				const before = await this.sig();
				this.popups.length = 0; this.downloads.length = 0;
				const a = await this.act(f.e, f.loc);
				await this.page.waitForTimeout(500);
				const after = await this.sig();
				row.result = `${a.note ? a.note + '; ' : ''}${this.diff(before, after)}${this.popups.length ? `; neues Fenster ${this.popups.join(', ')}` : ''}${this.downloads.length ? `; Download ${this.downloads.join(', ')}` : ''}`;
				if (a.kind !== 'feld') row.bild = await this.shot(e.name);
				const back = await this.cleanup(after);
				if (back) row.result += `; Rückweg: ${back}`;
				needSetup = after.url !== before.url || after.step !== before.step || !!this.opts.alwaysReset || (await this.sig()).dialogs.length > 0 || (this.opts.scope === 'dialog' && !after.dialogs.length);
			} catch (err) { row.result = `Fehler: ${String(err.message).split('\n')[0].slice(0, 120)}`; needSetup = true; }
			rows.push(row);
		}
		const textRows = base.texts.map((t) => ({ ...t, checks: textFindings(t) }));
		const rec = { screen: this.screen, state: this.state, label, project: test.info().project.name, url: base.url, heads: base.heads, scrollW: base.scrollW, vw: base.vw, w360, firstWords, overview, elements: rows, texts: textRows };
		writeFileSync(`${this.dir}/${this.screen}--${this.state}.json`, JSON.stringify(rec, null, 1));
		return rec;
	}
	// nur sammeln (Zustand ohne erneutes Antippen)
	async only(setup, label = '') {
		const p = this.page;
		await setup();
		await p.waitForTimeout(400);
		const base = await this.collect();
		this.nr = 0;
		const overview = { first: await this.shot('erster-blick'), full: await this.shot('ganz', true) };
		const firstWords = base.texts.filter((t) => t.first && !t.interactive).map((t) => t.text).join(' ').split(/\s+/).filter((w) => /[A-Za-zÄÖÜäöüß]{2,}/.test(w)).length;
		const rec = { screen: this.screen, state: this.state, label, project: test.info().project.name, url: base.url, heads: base.heads, scrollW: base.scrollW, firstWords, overview, onlyCollected: true, elements: base.els.map((e) => ({ ...e, checks: elFindings(e), result: 'nur gesammelt' })), texts: base.texts.map((t) => ({ ...t, checks: textFindings(t) })) };
		writeFileSync(`${this.dir}/${this.screen}--${this.state}.json`, JSON.stringify(rec, null, 1));
		return rec;
	}
}

// ---------- Aufbau ----------
async function blockExternal(page) {
	await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
}
async function doLogin(page, db) {
	if (db) { db.password = undefined; db.deleted = false; }
	await page.goto('/');
	await page.locator('input[type=email]').or(page.locator('nav.tabbar')).or(page.locator('main.ob, main.consent, main[data-step]')).first().waitFor({ timeout: 15000 }).catch(() => {});
	if (await page.locator('input[type=email]').isVisible().catch(() => false)) {
		await page.fill('input[type=email]', 'test@example.at', { timeout: 5000 });
		await page.fill('input[type=password]', 'x', { timeout: 5000 });
		await page.click('button:text-is("Anmelden")', { timeout: 5000 });
		await page.waitForFunction(() => !!localStorage.getItem('pocketbase_auth'), null, { timeout: 15000 }).catch(() => {});
		await page.waitForLoadState('networkidle').catch(() => {});
		await page.waitForTimeout(500);
	}
}
const authed = (page) => page.evaluate(() => { try { return !!JSON.parse(localStorage.getItem('pocketbase_auth') || 'null')?.token; } catch { return false; } }).catch(() => false);
async function ensure(page, db, url) {
	if (!(await authed(page)) && !/registrieren|datenschutz|ueber/.test(url)) await doLogin(page, db);
	await page.goto(url);
	await page.waitForTimeout(450);
	if (!(await authed(page)) && !/registrieren|datenschutz|ueber/.test(url)) { await doLogin(page, db); await page.goto(url); await page.waitForTimeout(450); }
}
async function openAll(page, scope = 'main') {
	for (let i = 0; i < 6; i++) {
		const n = await page.evaluate((s) => {
			const root = s === 'dialog' ? [...document.querySelectorAll('[role=dialog]')].at(-1) : document.querySelector(s);
			const closed = [...(root || document).querySelectorAll('details:not([open])')].filter((d) => d.checkVisibility?.() || d.parentElement?.closest('details[open]') || !d.parentElement?.closest('details'));
			closed.forEach((d) => { d.open = true; });
			return closed.length;
		}, scope);
		await page.waitForTimeout(250);
		if (!n) break;
	}
}

// ---------- Tests ----------
test('einstellungen: Bestandskonto mit Daten, alles offen', async ({ page }) => {
	test.setTimeout(1_800_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	db.about = { ...db.about, operator_ok: true };
	await doLogin(page, db);
	const inv = new Inv(page, 'einstellungen', 'daten-offen');
	await inv.run(async () => { await ensure(page, db, '/einstellungen'); await page.locator('main a.tl-acc-link').first().waitFor(); await openAll(page); }, {
		// Zerstörende Endaktionen hier nur öffnen, nicht bestätigen (eigene Sheets-Tests)
		skip: (e) => /Ausprobieren|Test-Mitteilung/.test(e.name) && false
	});
	for (const url of SETTINGS_PAGES) await new Inv(page, url.slice(1).replaceAll('/', '-'), 'daten-offen').run(async () => { await ensure(page, db, url); await page.locator('main h1').waitFor(); await openAll(page); }, {});
});

test('einstellungen: Zustände neu, kein Netz, zugeklappt, gesperrt', async ({ page, browser }) => {
	test.setTimeout(900_000);
	await blockExternal(page);
	let off = false;
	const db = await mockApi(page, { offline: () => off, preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await doLogin(page, db);
	await new Inv(page, 'einstellungen', 'zu').only(async () => { await ensure(page, db, '/einstellungen'); await page.locator('main a.tl-acc-link').first().waitFor(); }, 'erster Blick, alles zugeklappt');
	const goOff = async () => { off = false; await page.context().setOffline(false); await ensure(page, db, '/einstellungen'); await page.locator('main a.tl-acc-link').first().waitFor(); off = true; await page.context().setOffline(true); await page.evaluate(() => dispatchEvent(new Event('offline'))); await page.waitForTimeout(400); await openAll(page); };
	await new Inv(page, 'einstellungen', 'kein-netz').run(goOff, { label: 'ohne Netz, alles offen', max: 80 });
	await page.context().setOffline(false);
	off = false;
	// neues Konto
	const ctx = await browser.newContext({ ...test.info().project.use });
	const p2 = await ctx.newPage();
	await blockExternal(p2);
	const db2 = await mockApi(p2, { preset: { ...presetNewAccount({ standard: true }), consent: CONSENT_OK } });
	await doLogin(p2, db2);
	await new Inv(p2, 'einstellungen', 'neu').only(async () => { await ensure(p2, db2, '/einstellungen'); await page.waitForTimeout(300); await openAll(p2); }, 'neues Konto, alles offen');
	await ctx.close();
	// gesperrt (verschlüsselt, anderes Gerät)
	const ctx3 = await browser.newContext({ ...test.info().project.use });
	const p3 = await ctx3.newPage();
	await blockExternal(p3);
	const pr = presetRoutines();
	const db3 = await mockApi(p3, { preset: { ...pr, templates: pr.templates.map((t) => ({ ...t, user: VEC.uid })), consent: presetNewAccount().consent, user: { ...presetNewAccount().user, notify: pr.user?.notify, id: VEC.uid, created: '2026-12-05 09:00:00.000Z', e2e_on: true, crypt: VEC.crypt, enc_coach: blobOf('coach'), enc_profile: blobOf('profile') } } });
	await p3.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: VAULT }));
	await doLogin(p3, db3);
	await new Inv(p3, 'einstellungen', 'gesperrt').only(async () => { await ensure(p3, db3, '/einstellungen'); await openAll(p3); }, 'verschlüsselt, auf diesem Gerät gesperrt');
	await new Inv(p3, 'training', 'gesperrt').only(async () => { await ensure(p3, db3, '/einstellungen/training'); }, 'Trainingsprofil gesperrt');
	await new Inv(p3, 'sicherheit', 'gesperrt').run(async () => { await ensure(p3, db3, '/einstellungen/sicherheit'); await openAll(p3); }, { label: 'gesperrt: Entsperren' });
	await ctx3.close();
});

test('training: Trainingsprofil mit Daten und leer', async ({ page, browser }) => {
	test.setTimeout(1_500_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await doLogin(page, db);
	await new Inv(page, 'training', 'daten-offen').run(async () => { await ensure(page, db, '/einstellungen/training'); await page.waitForTimeout(300); await openAll(page); }, { label: 'Bestandskonto, alle Fragen offen' });
	const ctx = await browser.newContext({ ...test.info().project.use });
	const p2 = await ctx.newPage();
	await blockExternal(p2);
	const db2 = await mockApi(p2, { preset: { ...presetNewAccount({ standard: true }), consent: CONSENT_OK } });
	await doLogin(p2, db2);
	await new Inv(p2, 'training', 'leer').only(async () => { await ensure(p2, db2, '/einstellungen/training'); await openAll(p2); }, 'neues Konto, leer');
	await ctx.close();
});

test('sheets: Einschränkung, Passwort, Einladen, Melden, Konto löschen, Abmelden', async ({ page }) => {
	test.setTimeout(1_800_000);
	await blockExternal(page);
	let off = false;
	const db = await mockApi(page, { offline: () => off, preset: { ...presetRoutines(), consent: CONSENT_OK } });
	db.about = { ...db.about, operator_ok: true };
	await doLogin(page, db);
	const sheet = (s, st) => new Inv(page, s, st, { scope: 'dialog' });
	await sheet('sheet-einschraenkung', 'leer').run(async () => { await ensure(page, db, '/einstellungen/training'); await page.getByRole('button', { name: 'Einschränkung hinzufügen' }).click(); await page.waitForTimeout(400); }, { label: 'Sheet Einschränkung, leer' });
	await sheet('sheet-einschraenkung', 'schulter').run(async () => { await ensure(page, db, '/einstellungen/training'); await page.getByRole('button', { name: 'Einschränkung hinzufügen' }).click(); await page.waitForTimeout(400); await page.getByRole('dialog').getByRole('radio').first().click(); await page.waitForTimeout(300); await openAll(page, 'dialog'); }, { label: 'Sheet Einschränkung, Bereich gewählt' });
	const openAcc = async (id) => { await openSetting(page, id, { goto: false }); await page.waitForTimeout(300); };
	await sheet('sheet-passwort', 'offen').run(async () => { await ensure(page, db, '/einstellungen'); await openAcc('anmeldung'); await page.getByRole('button', { name: 'Passwort ändern' }).click(); await page.waitForTimeout(400); }, { label: 'Sheet Passwort ändern' });
	await sheet('sheet-einladen', 'offen').run(async () => { await ensure(page, db, '/einstellungen'); await openAcc('freunde'); await page.waitForTimeout(600); await page.getByRole('button', { name: 'Freund einladen' }).click(); await page.waitForTimeout(900); }, { label: 'Sheet Einladung' });
	await sheet('sheet-melden', 'offen').run(async () => { await ensure(page, db, '/einstellungen'); await page.getByRole('button', { name: 'Fehler oder Idee melden' }).first().click(); await page.waitForTimeout(400); await openAll(page, 'dialog'); }, { label: 'Sheet Melden' });
	await sheet('sheet-konto-loeschen', 'offen').run(async () => { await ensure(page, db, '/einstellungen'); await openAcc('konto-loeschen'); await page.locator('main').getByRole('button', { name: 'Konto löschen' }).click(); await page.waitForTimeout(400); }, { label: 'Sheet Konto löschen', skip: (e) => /endgültig|Weiter zum Löschen/i.test(e.name) });
	// Konto löschen: falsches Passwort und Weiter (Rückfrage), nicht endgültig
	const dl = sheet('sheet-konto-loeschen', 'passwort');
	await dl.run(async () => {
		await ensure(page, db, '/einstellungen'); await openAcc('konto-loeschen'); await page.locator('main').getByRole('button', { name: 'Konto löschen' }).click(); await page.waitForTimeout(400);
		const pw = page.getByRole('dialog').locator('input[type=password]');
		if (await pw.count()) await pw.fill('falsch');
		const go = page.getByRole('dialog').getByRole('button', { name: /Weiter|Löschen/ }).last();
		if (await go.count()) { await go.click().catch(() => {}); await page.waitForTimeout(800); }
	}, { label: 'Sheet Konto löschen nach falschem Passwort', skip: (e) => /endgültig/i.test(e.name) });
	// Abmelden mit Wartendem
	await page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'gk', session: { started: new Date().toISOString(), kind: 'kraft', duration_min: 60 }, sets: [], cardio: [], doneSets: 0, doneCardio: 0 }])));
	off = true;
	await sheet('sheet-abmelden', 'wartend').run(async () => {
		off = false; await page.goto('/einstellungen'); await page.waitForTimeout(400); off = true;
		await page.evaluate(() => { if (!localStorage.getItem('tl-outbox') || localStorage.getItem('tl-outbox') === '[]') localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'gk', session: { started: new Date().toISOString(), kind: 'kraft', duration_min: 60 }, sets: [], cardio: [], doneSets: 0, doneCardio: 0 }])); });
		await page.getByRole('button', { name: 'Abmelden', exact: true }).click(); await page.waitForTimeout(900);
	}, { label: 'Sheet Trotzdem abmelden?', skip: (e) => /Abmelden und Daten löschen/.test(e.name) });
	off = false;
	// zum Schluss: zerstörend im Mock
	await ensure(page, db, '/einstellungen');
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	await page.waitForTimeout(900);
	const d = page.getByRole('dialog');
	if (await d.count()) { await d.getByRole('button', { name: 'Abmelden und Daten löschen' }).click(); await page.waitForTimeout(900); }
	await page.screenshot({ path: `${ROOT}/${test.info().project.name}/sheet-abmelden--wartend--900-nach-abmelden-und-loeschen.png` });
});

test('konto-loeschen: endgültig im Mock', async ({ page }) => {
	test.setTimeout(300_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await doLogin(page, db);
	const inv = new Inv(page, 'sheet-konto-loeschen', 'endgueltig', { scope: 'dialog' });
	await ensure(page, db, '/einstellungen');
	await openSetting(page, 'konto-loeschen', { goto: false });
	await page.locator('main').getByRole('button', { name: 'Konto löschen' }).click();
	await page.waitForTimeout(400);
	const log = [];
	const dlg = page.getByRole('dialog').last();
	const pw = dlg.locator('input[type=password]');
	if (await pw.count()) await pw.fill('x');
	for (let i = 0; i < 4; i++) {
		const btns = await dlg.getByRole('button').allInnerTexts();
		log.push(`Knöpfe: ${btns.join(' | ')}`);
		inv.nr++; await inv.shot(`schritt-${i}`);
		const go = dlg.getByRole('button', { name: /Weiter zum Löschen|endgültig|Konto löschen|Löschen/ }).last();
		if (!(await go.count())) break;
		const conf = dlg.locator('input[type=checkbox]');
		if (await conf.count()) await conf.first().check({ force: true }).catch(() => {});
		await go.click().catch(() => {});
		await page.waitForTimeout(1200);
		if (!(await page.getByRole('dialog').count())) break;
	}
	inv.nr++; await inv.shot('danach');
	log.push(`URL danach ${page.url()} · Text: ${(await page.locator('body').innerText()).slice(0, 300).replace(/\n/g, ' / ')}`);
	writeFileSync(`${inv.dir}/sheet-konto-loeschen--endgueltig.log.json`, JSON.stringify({ log, deleted: db.deleted }, null, 1));
});

test('sicherheit: aus (Bestand), nötig (neu), Einrichten-Schritte, an', async ({ page, browser }) => {
	test.setTimeout(1_500_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await doLogin(page, db);
	await new Inv(page, 'sicherheit', 'aus-bestand').run(async () => { await ensure(page, db, '/einstellungen/sicherheit'); await openAll(page); }, { label: 'Bestandskonto, aus', skip: () => false });
	// neues Konto: nötig, Einrichten-Fluss
	const ctx = await browser.newContext({ ...test.info().project.use });
	const p = await ctx.newPage();
	await blockExternal(p);
	const pr = presetRoutines();
	const db2 = await mockApi(p, { preset: { ...pr, templates: pr.templates.map((t) => ({ ...t, user: VEC.uid })), consent: presetNewAccount().consent, user: { ...presetNewAccount().user, notify: pr.user?.notify, id: VEC.uid, created: '2026-12-05 09:00:00.000Z' } } });
	await p.route('**/__vault/vault.js', (r) => r.fulfill({ contentType: 'text/javascript', body: VAULT }));
	await doLogin(p, db2);
	const go = async () => { await ensure(p, db2, '/einstellungen/sicherheit'); await openAll(p); };
	await new Inv(p, 'sicherheit', 'noetig-neu').run(go, { label: 'neues Konto, nötig' });
	const toPass = async () => { await go(); await p.getByRole('button', { name: /einrichten/i }).first().click(); await p.waitForTimeout(500); };
	await new Inv(p, 'sicherheit', 'schritt-passphrase').run(toPass, { label: 'Einrichten: Passphrase' });
	// Fehler: leere / ungleiche Passphrase
	await toPass();
	const weiter = p.getByRole('button', { name: 'Weiter' });
	const e1 = new Inv(p, 'sicherheit', 'passphrase-fehler');
	await e1.only(async () => { await weiter.click().catch(() => {}); await p.waitForTimeout(500); }, 'Weiter ohne Eingabe');
	await p.getByLabel('Passphrase', { exact: true }).fill('kurz');
	await p.getByLabel('Passphrase wiederholen').fill('anders');
	await new Inv(p, 'sicherheit', 'passphrase-ungleich').only(async () => { await weiter.click().catch(() => {}); await p.waitForTimeout(600); }, 'zu kurz und ungleich');
	const toCode = async () => { await toPass(); await p.getByLabel('Passphrase', { exact: true }).fill('Blaue Scheibe am Abend 17'); await p.getByLabel('Passphrase wiederholen').fill('Blaue Scheibe am Abend 17'); await p.getByRole('button', { name: 'Weiter' }).click(); await p.getByRole('heading', { name: 'Schreib diesen Code auf' }).waitFor({ timeout: 25000 }); };
	await new Inv(p, 'sicherheit', 'schritt-code').run(toCode, { label: 'Einrichten: Code aufschreiben', max: 30 });
	await toCode();
	await new Inv(p, 'sicherheit', 'code-fehler').only(async () => { await p.getByLabel(/^Zur Kontrolle/).fill('ZZZZ'); await p.getByRole('button', { name: 'Verschlüsselung einschalten' }).click().catch(() => {}); await p.waitForTimeout(800); }, 'falscher Block');
	const blocks = await p.locator('.codeblocks li span').allTextContents();
	const k = Number((await p.getByText(/^Zur Kontrolle: Block \d abtippen/).textContent()).match(/Block (\d)/)[1]);
	await p.getByLabel('Ich habe den Code sicher notiert').check({ force: true });
	await p.getByLabel(/^Zur Kontrolle/).fill(blocks[k - 1]);
	await p.getByRole('button', { name: 'Verschlüsselung einschalten' }).click();
	await p.waitForTimeout(3500);
	await new Inv(p, 'sicherheit', 'an-entsperrt').run(async () => { await ensure(p, db2, '/einstellungen/sicherheit'); await p.waitForTimeout(500); await openAll(p); }, { label: 'an, entsperrt', skip: (e) => /zurücksetzen|neu erzeugen/i.test(e.name) && false });
	await ctx.close();
});

test('login, passwort-vergessen, registrieren, einwilligung', async ({ page, browser }) => {
	test.setTimeout(1_500_000);
	await blockExternal(page);
	const inDays = (n) => new Date(Date.now() + n * 86400000).toISOString();
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK, resetCodes: [{ code: '2345ABCD', expires: inDays(0.02) }], regCodes: [{ code: '7KQ4M2XD', inviter: 'Lena', expires: inDays(10) }, { code: 'ABCD2345', inviter: '', expires: inDays(-1) }] } });
	db.about = { ...db.about, operator_ok: true };
	const out = async () => { await page.goto('/'); await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('tl-') || k.startsWith('pocketbase')) localStorage.removeItem(k); }); await page.goto('/'); await page.waitForTimeout(400); };
	await new Inv(page, 'login', 'leer', { scope: 'body', alwaysReset: false }).run(out, { label: 'Anmelden leer', skip: () => false });
	await new Inv(page, 'login', 'fehler', { scope: 'body' }).only(async () => { await out(); await page.fill('input[type=email]', 'test@example.at'); await page.fill('input[type=password]', 'falsch'); await page.click('button:text-is("Anmelden")'); await page.waitForTimeout(1200); }, 'falsches Passwort');
	await new Inv(page, 'login', 'leer-absenden', { scope: 'body' }).only(async () => { await out(); await page.click('button:text-is("Anmelden")'); await page.waitForTimeout(800); }, 'leer absenden');
	await new Inv(page, 'login', 'kein-netz', { scope: 'body' }).only(async () => { await out(); await page.context().setOffline(true); await page.evaluate(() => dispatchEvent(new Event('offline'))); await page.fill('input[type=email]', 'test@example.at'); await page.fill('input[type=password]', 'x'); await page.click('button:text-is("Anmelden")').catch(() => {}); await page.waitForTimeout(1200); await page.context().setOffline(false); }, 'kein Netz');
	const forgot = async () => { await out(); await page.fill('input[type=email]', 'test@example.at'); await page.getByRole('button', { name: 'Passwort vergessen?' }).click(); await page.waitForTimeout(400); };
	await new Inv(page, 'sheet-passwort-vergessen', 'offen', { scope: 'dialog' }).run(forgot, { label: 'Sheet Passwort vergessen' });
	await new Inv(page, 'sheet-passwort-vergessen', 'fehler', { scope: 'dialog' }).only(async () => { await forgot(); const fs = page.getByRole('dialog'); await fs.getByRole('button', { name: 'Ich habe schon einen Code' }).click(); await fs.getByLabel('Code').fill('ZZZZ-ZZZZ'); await fs.getByLabel('Neues Passwort').fill('kurz'); await fs.getByRole('button', { name: 'Passwort setzen' }).click(); await page.waitForTimeout(1000); }, 'falscher Code, kurzes Passwort');
	await new Inv(page, 'sheet-passwort-vergessen', 'erfolg', { scope: 'body' }).only(async () => { await forgot(); const fs = page.getByRole('dialog'); await fs.getByRole('button', { name: 'Ich habe schon einen Code' }).click(); await fs.getByLabel('Code').fill('2345-abcd'); await fs.getByLabel('Neues Passwort').fill('neues-passwort-1'); await fs.getByRole('button', { name: 'Passwort setzen' }).click(); await page.waitForTimeout(2000); }, 'nach Passwort setzen');
	db.password = undefined;
	// registrieren
	const reg = async () => { await out(); await page.goto('/registrieren'); await page.waitForTimeout(500); };
	await new Inv(page, 'registrieren', 'code', { scope: 'body' }).run(reg, { label: 'Code eingeben' });
	for (const [st, code] of [['code-falsch', 'ZZZZ-ZZZZ'], ['code-abgelaufen', 'ABCD-2345'], ['code-leer', '']]) {
		await new Inv(page, 'registrieren', st, { scope: 'body' }).only(async () => { await reg(); await page.getByLabel('Einladungscode').fill(code); await page.getByRole('button', { name: 'Code prüfen' }).click(); await page.waitForTimeout(900); }, st);
	}
	const form = async () => { await out(); await page.goto('/registrieren#code=7kq4-m2xd'); await page.locator('main.reg[data-step=form]').waitFor(); await page.waitForTimeout(300); };
	await new Inv(page, 'registrieren', 'formular', { scope: 'body' }).run(form, { label: 'Formular', skip: () => false });
	await new Inv(page, 'registrieren', 'formular-fehler', { scope: 'body' }).only(async () => { await form(); await page.locator('label[data-consent=a]').click(); await page.getByRole('button', { name: 'Konto anlegen' }).click(); await page.waitForTimeout(800); }, 'leer absenden');
	await new Inv(page, 'registrieren', 'formular-ungueltig', { scope: 'body' }).only(async () => { await form(); await page.getByLabel('E-Mail').fill('kein-at'); await page.locator('#rg-pw').fill('kurz'); await page.getByLabel('E-Mail').focus(); await page.waitForTimeout(500); await page.getByRole('button', { name: 'Konto anlegen' }).click().catch(() => {}); await page.waitForTimeout(800); }, 'ungültige Mail, kurzes Passwort');
	// einwilligung: neue Fassung und Pflicht
	for (const [st, preset] of [['neue-fassung', { ...presetRoutines(), consent: CONSENT_OK.map((c) => ({ ...c, policy: 11 })) }], ['pflicht', presetDashboard()]]) {
		const ctx = await browser.newContext({ ...test.info().project.use });
		const p = await ctx.newPage();
		await blockExternal(p);
		const d = await mockApi(p, { preset });
		const go = async () => { await doLogin(p, d); await p.goto('/einwilligung'); await p.waitForTimeout(800); await openAll(p); };
		await new Inv(p, 'einwilligung', st, { scope: 'body' }).run(go, { label: `Einwilligung ${st}` });
		await ctx.close();
	}
});

test('willkommen: jeder Schritt, jede Option', async ({ browser }) => {
	test.setTimeout(2_400_000);
	const fresh = async () => {
		const ctx = await browser.newContext({ ...test.info().project.use });
		const p = await ctx.newPage();
		await blockExternal(p);
		await p.clock.install({ time: new Date('2026-12-14T07:30:00Z') });
		const db = await mockApi(p, { preset: presetNewAccount() });
		db.about = { ...db.about, operator_ok: true };
		await p.goto('/');
		await p.fill('input[type=email]', 'test@example.at');
		await p.fill('input[type=password]', 'x');
		await p.click('button:text-is("Anmelden")');
		await p.waitForURL(/willkommen|einwilligung/, { timeout: 15000 }).catch(() => {});
		await p.waitForTimeout(800);
		return { ctx, p, db };
	};
	const advanceOne = async (p) => {
		const step = await p.locator('main.ob').getAttribute('data-step').catch(() => null);
		if (!step) { await p.waitForTimeout(600); return; }
		if (step === 'daten' || step === 'gesundheitsangaben') { const c = p.locator('label[data-consent]'); for (let j = 0; j < await c.count(); j++) await c.nth(j).click().catch(() => {}); }
		if (step === 'gesundheit') { const n = p.getByRole('radio', { name: 'Nein' }); if (await n.count()) await n.first().click().catch(() => {}); const k = p.getByRole('button', { name: 'Keine', exact: true }); if (await k.count()) await k.click().catch(() => {}); }
		await p.locator('.ob-bar button.primary').click().catch(() => {});
		await p.waitForTimeout(1000);
		const now = await p.locator('main.ob').getAttribute('data-step').catch(() => null);
		if (now === step && step === 'ueber') { const s = p.locator('main.ob [role=radio]'); if (await s.count()) await s.first().click().catch(() => {}); await p.locator('.ob-bar button.primary').click().catch(() => {}); await p.waitForTimeout(1000); }
	};
	const advance = async (p, target) => {
		for (let i = 0; i < 14; i++) {
			const step = await p.locator('main.ob').getAttribute('data-step').catch(() => null);
			if (step === target) return true;
			await advanceOne(p);
		}
		return false;
	};
	const { ctx, p } = await fresh();
	const order = [];
	for (let i = 0; i < 14; i++) {
		const step = await p.locator('main.ob').getAttribute('data-step').catch(() => null);
		if (!step) break;
		if (!order.includes(step)) order.push(step);
		if (step === 'fertig') break;
		await advanceOne(p);
	}
	await ctx.close();
	writeFileSync(`${ROOT}/${test.info().project.name}/willkommen--schritte.json`, JSON.stringify(order));
	// je Schritt eigener Kontext; Setup = Kontext neu bis zum Schritt
	for (const step of order) {
		let cur = await fresh();
		const reach = async () => {
			const s = await cur.p.locator('main.ob').getAttribute('data-step').catch(() => null);
			if (s !== step) { await cur.ctx.close(); cur = await fresh(); await advance(cur.p, step); }
			await openAll(cur.p);
		};
		await advance(cur.p, step);
		const inv = new Inv(cur.p, 'willkommen', step, { scope: 'body' });
		// Setup prüft den Schritt; nur bei Wechsel neuer Kontext
		const proxy = new Proxy(inv, { get: (t, k) => (k === 'page' ? cur.p : t[k]) });
		void proxy;
		inv.page = cur.p;
		await inv.run(async () => { await reach(); inv.page = cur.p; }, { label: `Onboarding ${step}` });
		await cur.ctx.close();
	}
});

test('datenschutz, ueber, lizenzen, bildnachweise', async ({ page }) => {
	test.setTimeout(1_800_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	db.about = { ...db.about, operator_ok: true, operator: db.about.operator || { name: 'Max Muster', address: 'Musterweg 1, 5550 Radstadt', email: 'kontakt@example.at' } };
	await doLogin(page, db);
	for (const [s, url] of [['ueber', '/ueber'], ['lizenzen', '/ueber/lizenzen'], ['bildnachweise', '/einstellungen/bildnachweise'], ['datenschutz', '/datenschutz']]) {
		await new Inv(page, s, 'angemeldet').run(async () => { await ensure(page, db, url); await page.waitForTimeout(300); await openAll(page); }, { label: `${s} angemeldet`, max: s === 'bildnachweise' || s === 'lizenzen' ? 60 : 200 });
	}
	await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('tl-') || k.startsWith('pocketbase')) localStorage.removeItem(k); });
	await new Inv(page, 'datenschutz', 'abgemeldet', { scope: 'body' }).only(async () => { await page.goto('/datenschutz'); await page.waitForTimeout(600); await openAll(page, 'body'); }, 'ohne Anmeldung');
	await new Inv(page, 'ueber', 'abgemeldet', { scope: 'body' }).only(async () => { await page.goto('/ueber'); await page.waitForTimeout(600); }, 'ohne Anmeldung');
});

// ---------- Nachträge (Zustände, die der erste Lauf nicht erreichte) ----------
test('nachtrag: abmelden mit Wartendem', async ({ page }) => {
	test.setTimeout(600_000);
	await blockExternal(page);
	let off = false;
	const db = await mockApi(page, { offline: () => off, preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await doLogin(page, db);
	const outbox = () => page.evaluate(() => localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'gk', session: { started: new Date().toISOString(), kind: 'kraft', duration_min: 60 }, sets: [], cardio: [], doneSets: 0, doneCardio: 0 }])));
	const setup = async () => { off = false; await ensure(page, db, '/einstellungen'); await page.locator('main a.tl-acc-link').first().waitFor(); await outbox(); off = true; await page.getByRole('button', { name: 'Abmelden', exact: true }).click(); await page.getByRole('dialog').waitFor({ timeout: 8000 }); await page.waitForTimeout(400); };
	await new Inv(page, 'sheet-abmelden', 'wartend', { scope: 'dialog' }).run(setup, { label: 'Sheet Trotzdem abmelden?', skip: (e) => /Abmelden und Daten löschen/.test(e.name) });
	await setup();
	await page.getByRole('dialog').getByRole('button', { name: 'Abmelden und Daten löschen' }).click();
	await page.waitForTimeout(1200);
	await page.screenshot({ path: `${ROOT}/${test.info().project.name}/sheet-abmelden--wartend--900-nach-abmelden-und-loeschen.png` });
	off = false;
	// ohne Wartendes: Abmelden ohne Rückfrage
	await doLogin(page, db);
	await ensure(page, db, '/einstellungen');
	await page.getByRole('button', { name: 'Abmelden', exact: true }).click();
	await page.waitForTimeout(1500);
	await page.screenshot({ path: `${ROOT}/${test.info().project.name}/sheet-abmelden--ohne--901-direkt.png` });
	writeFileSync(`${ROOT}/${test.info().project.name}/sheet-abmelden--ohne.log.json`, JSON.stringify({ url: page.url(), dialog: await page.getByRole('dialog').count() }));
});

test('nachtrag: konto löschen bis zum Ende', async ({ page }) => {
	test.setTimeout(600_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await doLogin(page, db);
	const inv = new Inv(page, 'sheet-konto-loeschen', 'ende', { scope: 'dialog' });
	const log = [];
	const open2 = async () => { await ensure(page, db, '/einstellungen'); await openSetting(page, 'konto-loeschen', { goto: false }); await page.waitForTimeout(300); await page.locator('main').getByRole('button', { name: 'Konto löschen' }).click(); await page.waitForTimeout(400); await page.getByRole('dialog').getByRole('button', { name: 'Weiter zum Löschen' }).click(); await page.waitForTimeout(500); };
	await inv.run(open2, { label: 'Schritt 2 „Wirklich löschen?“', skip: (e) => /ENDGÜLTIG/i.test(e.name) });
	for (const [name, pw] of [['leer', ''], ['falsch', 'falsch-123'], ['richtig', 'x']]) {
		await open2();
		await page.getByRole('dialog').locator('input[type=password]').fill(pw);
		const t0 = Date.now();
		await page.getByRole('dialog').getByRole('button', { name: /endgültig löschen/i }).click();
		await page.waitForTimeout(1500);
		const st = await inv.sig();
		inv.nr = 950 + log.length;
		const f = await inv.shot(`endgueltig-${name}`);
		log.push({ name, ms: Date.now() - t0, url: st.url, dialogs: st.dialogs, status: st.status, text: st.text.slice(0, 12), bild: f, deleted: !!db.deleted });
	}
	writeFileSync(`${inv.dir}/sheet-konto-loeschen--ende.log.json`, JSON.stringify(log, null, 1));
});

test('nachtrag: login ohne Netz', async ({ page }) => {
	test.setTimeout(300_000);
	let off = false;
	await blockExternal(page);
	await mockApi(page, { offline: () => off, preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await page.goto('/');
	await page.waitForTimeout(500);
	off = true;
	await page.context().setOffline(true);
	await page.evaluate(() => dispatchEvent(new Event('offline')));
	await page.waitForTimeout(300);
	const inv = new Inv(page, 'login', 'kein-netz', { scope: 'body' });
	await inv.only(async () => { await page.fill('input[type=email]', 'test@example.at'); await page.fill('input[type=password]', 'x'); await page.click('button:text-is("Anmelden")').catch(() => {}); await page.waitForTimeout(1500); }, 'Anmelden ohne Netz');
	await new Inv(page, 'login', 'kein-netz-passkey', { scope: 'body' }).only(async () => { await page.getByRole('button', { name: 'Mit Passkey anmelden' }).click().catch(() => {}); await page.waitForTimeout(1200); }, 'Passkey ohne Netz');
	await new Inv(page, 'sheet-passwort-vergessen', 'kein-netz', { scope: 'dialog' }).only(async () => { await page.getByRole('button', { name: 'Passwort vergessen?' }).click(); await page.waitForTimeout(500); const fs = page.getByRole('dialog'); await fs.getByRole('button', { name: 'Ich habe schon einen Code' }).click(); await fs.getByLabel('Code').fill('2345-abcd'); await fs.getByLabel('Neues Passwort').fill('neues-passwort-1'); await fs.getByRole('button', { name: 'Passwort setzen' }).click({ timeout: 2000 }).catch(() => {}); await page.waitForTimeout(1200); }, 'Passwort setzen ohne Netz');
	await page.context().setOffline(false);
});

test('nachtrag: Darstellung, jede Farbe und jedes Theme', async ({ page }) => {
	test.setTimeout(600_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await doLogin(page, db);
	await ensure(page, db, '/einstellungen');
	await openSetting(page, 'darstellung', { goto: false });
	await page.waitForTimeout(400);
	await openAll(page);
	const inv = new Inv(page, 'einstellungen', 'darstellung');
	const log = [];
	const radios = page.locator('main [role=radio], main input[type=radio]');
	const n = await radios.count();
	for (let i = 0; i < n; i++) {
		const r = radios.nth(i);
		const label = (await r.getAttribute('aria-label')) || (await r.evaluate((e) => (e.labels?.[0]?.innerText || e.innerText || e.value || '').trim()));
		const group = await r.evaluate((e) => e.closest('[role=radiogroup], fieldset')?.getAttribute('aria-label') || e.closest('[role=radiogroup], fieldset')?.querySelector('legend')?.innerText || e.name || '');
		await r.scrollIntoViewIfNeeded().catch(() => {});
		const before = await inv.sig();
		await (await r.evaluate((e) => e.tagName === 'INPUT' && e.getBoundingClientRect().width < 4) ? r.locator('xpath=ancestor::label[1]') : r).click({ timeout: 4000 }).catch((e) => log.push({ i, err: String(e.message).slice(0, 100) }));
		await page.waitForTimeout(450);
		const after = await inv.sig();
		inv.nr = i + 1;
		const f = await inv.shot(`${group}-${label}`);
		log.push({ i, group, label, result: inv.diff(before, after), checked: await r.evaluate((e) => e.getAttribute('aria-checked') || String(e.checked)), bild: f });
	}
	writeFileSync(`${inv.dir}/einstellungen--darstellung.log.json`, JSON.stringify(log, null, 1));
});

test('nachtrag: datenschutz und ueber ohne Anmeldung', async ({ page }) => {
	test.setTimeout(1_200_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	db.about = { ...db.about, operator_ok: true };
	await doLogin(page, db);
	try {
		await new Inv(page, 'datenschutz', 'angemeldet').run(async () => { await ensure(page, db, '/datenschutz'); await page.waitForTimeout(300); await openAll(page); }, { label: 'datenschutz angemeldet' });
	} catch (e) { writeFileSync(`${ROOT}/${test.info().project.name}/datenschutz--fehler.txt`, String(e.stack)); }
	await page.evaluate(() => { for (const k of Object.keys(localStorage)) if (k.startsWith('tl-') || k.startsWith('pocketbase')) localStorage.removeItem(k); });
	await new Inv(page, 'datenschutz', 'abgemeldet', { scope: 'body' }).only(async () => { await page.goto('/datenschutz'); await page.waitForTimeout(800); await openAll(page, 'body'); }, 'ohne Anmeldung');
	await new Inv(page, 'ueber', 'abgemeldet', { scope: 'body' }).only(async () => { await page.goto('/ueber'); await page.waitForTimeout(800); }, 'ohne Anmeldung');
});

test('nachtrag: Körperprofil mit einem ungültigen Feld verlassen', async ({ page }) => {
	test.setTimeout(300_000);
	await blockExternal(page);
	const db = await mockApi(page, { preset: { ...presetRoutines(), consent: CONSENT_OK } });
	await doLogin(page, db);
	await ensure(page, db, '/einstellungen');
	await openSetting(page, 'koerperprofil', { goto: false });
	await page.waitForTimeout(300);
	await page.getByLabel('Größe (cm)').fill('181');
	await page.locator('#birth-year').fill('80');
	await page.keyboard.press('Tab');
	await page.waitForTimeout(1200);
	const inv = new Inv(page, 'einstellungen', 'profil-ungueltig');
	inv.nr = 1; await inv.shot('vor-verlassen');
	await page.locator('nav.tabbar a[href="/"]').click();
	await page.waitForTimeout(1200);
	const dlg = await page.getByRole('dialog').count();
	inv.nr = 2; await inv.shot('nach-tab-start');
	if (dlg) await page.getByRole('dialog').getByRole('button', { name: 'Korrigieren' }).click();
	else await page.locator('nav.tabbar a[href="/einstellungen"]').click();
	await page.waitForTimeout(900);
	await openSetting(page, 'koerperprofil', { goto: false }).catch(() => {});
	await page.waitForTimeout(400);
	const cm = await page.getByLabel('Größe (cm)').inputValue().catch(() => '?');
	inv.nr = 3; await inv.shot('zurueck');
	writeFileSync(`${inv.dir}/einstellungen--profil-ungueltig.log.json`, JSON.stringify({ dialogBeimVerlassen: dlg, groesseDanach: cm, serverHeight: db.user.profile?.height_cm ?? null }));
});
