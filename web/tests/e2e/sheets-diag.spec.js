import { test, devices } from '@playwright/test';
import { mockApi, login, startRoutine } from '../helpers/mock-api.js';
const { defaultBrowserType, ...ip } = devices['iPhone 12'];
test.use(ip);
const probe = (v) => {
	const m = window.__m = {};
	const at = () => Math.round(performance.now());
	addEventListener('click', () => { m.click = at(); }, true);
	const vt = document.startViewTransition?.bind(document);
	if (vt) document.startViewTransition = (cb) => { m.vt = at(); const x = vt(async () => { m.cb = at(); await cb(); m.dom = at(); }); x.ready.then(() => { m.ready = at(); }, () => {}); x.finished.then(() => { m.end = at(); }, () => {}); return x; };
	if (v === 'nolive') { const an = Element.prototype.animate; Element.prototype.animate = function (f, o) { const a = an.call(this, f, o); if (/^depth-(live|recede|entry)/.test(o?.id || '')) a.finish(); return a; }; }
};
const CSS = {};
const PARTS = { a: ['base', 'srgb', 'plain', 'bgset', 'bgsec', 'bgprim'], b: ['base', 'st', 'dial', 'card3', 'hero3', 'combo'] };
const VARS = PARTS[process.env.TEIL || 'a'];
for (let i = 0; i < 8; i++) for (const v of VARS) test(`diag ${v} ${i}`, async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.addInitScript(probe, v);
	await mockApi(page);
	await login(page);
	if (CSS[v]) await page.addStyleTag({ content: CSS[v] }).catch(() => page.evaluate((c) => { const s = new CSSStyleSheet(); s.replaceSync(c); document.adoptedStyleSheets = [s]; }, CSS[v]));
	const removed = await page.evaluate((v) => {
		let n = 0;
		const hit = { bgset: /^:root \.set/, bgsec: /\.secondary/, bgprim: /:is\(\.primary/, st: /button\.st/, dial: /\.dial/ }[v];
		const each = (o, f) => { for (const r of o.cssRules) { if (r.selectorText) f(r); if (r.cssRules) each(r, f); } };
		const edit = (r) => {
			const st = r.style, bg = st.backgroundImage;
			if (hit?.test(r.selectorText) && /gradient/.test(st.cssText)) { st.setProperty('background-image', 'none'); n++; }
			if ((v === 'srgb' || v === 'combo') && /gradient\(/.test(bg)) { st.setProperty('background-image', bg.replace(/(linear|radial)-gradient\((\d+deg|circle[^,]*)?,?/g, (_, k, d) => `${k}-gradient(${d ? `${d} ` : ''}in srgb,`)); if (st.backgroundImage !== bg) n++; }
			if (v === 'plain' && /oklch|color-mix/.test(bg) && /^:root/.test(r.selectorText)) { st.setProperty('background-image', 'linear-gradient(rgba(255,255,255,.1), rgba(255,255,255,0) 60%)'); n++; }
			const cut = (name, keep) => { const x = st.getPropertyValue(name); if (!x || x.trim() === 'none') return; const l = x.split(/,(?![^(]*\))/); if (l.length > keep) { st.setProperty(name, l.slice(0, keep).join(',')); n++; } };
			if (v === 'card3' || v === 'combo') cut('--card-shadow', 3);
			if (v === 'hero3' || v === 'combo') cut('--hero-shadow', 2);
		};
		for (const s of document.styleSheets) { try { each(s, edit); } catch { /* fremd */ } }
		return n;
	}, v);
	await startRoutine(page);
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).waitFor({ timeout: 30000 });
	const s = await page.waitForFunction(() => window.__m.end && window.__m, null, { timeout: 30000 }).then((h) => h.jsonValue());
	// Reiner Stil- und Layoutaufwand der Einheit, ohne Zeichnen
	const style = await page.evaluate(() => { const t = performance.now(); for (let k = 0; k < 10; k++) { document.documentElement.classList.toggle('zz'); document.documentElement.style.setProperty('--zz', k); getComputedStyle(document.querySelector('header.bar')).color; document.body.offsetHeight; } return Math.round((performance.now() - t) / 10); });
	console.log(`\nR ${v} alt ${s.cb - s.vt} dom ${s.dom - s.cb} neu ${s.ready - s.dom} lauf ${s.end - s.ready} stil ${style} weg ${removed}`);
});
