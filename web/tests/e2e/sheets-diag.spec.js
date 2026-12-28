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
const CSS = {
	noshadow: '*,*::before,*::after{box-shadow:none!important}',
	nobgimg: '*,*::before,*::after{background-image:none!important}',
	nocardshadow: ':root,:root *{--card-shadow:none!important;--hero-shadow:none!important}',
	noinset: ':root,:root *{--edge-hi:transparent!important}',
	noblur: '*,*::before,*::after{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;filter:none!important}'
};
const VARS = ['base', 'norelief', 'nolive', ...Object.keys(CSS)];
for (let i = 0; i < 8; i++) for (const v of VARS) test(`diag ${v} ${i}`, async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.addInitScript(probe, v);
	await mockApi(page);
	await login(page);
	if (CSS[v]) await page.addStyleTag({ content: CSS[v] }).catch(() => page.evaluate((c) => { const s = new CSSStyleSheet(); s.replaceSync(c); document.adoptedStyleSheets = [s]; }, CSS[v]));
	const removed = v !== 'norelief' ? 0 : await page.evaluate(() => {
		let n = 0;
		const walk = (o) => { for (let k = o.cssRules.length - 1; k >= 0; k--) { const r = o.cssRules[k]; if (r.selectorText && /^:root (:is|\.|button|input|\[|:not|nav)/.test(r.selectorText) && r.style.boxShadow) { o.deleteRule(k); n++; } else if (r.cssRules && !r.selectorText) walk(r); } };
		for (const s of document.styleSheets) { try { walk(s); } catch { /* fremd */ } }
		return n;
	});
	await startRoutine(page);
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).waitFor({ timeout: 30000 });
	const s = await page.waitForFunction(() => window.__m.end && window.__m, null, { timeout: 30000 }).then((h) => h.jsonValue());
	// Reiner Stil- und Layoutaufwand der Einheit, ohne Zeichnen
	const style = await page.evaluate(() => { const t = performance.now(); for (let k = 0; k < 10; k++) { document.documentElement.classList.toggle('zz'); document.documentElement.style.setProperty('--zz', k); getComputedStyle(document.querySelector('header.bar')).color; document.body.offsetHeight; } return Math.round((performance.now() - t) / 10); });
	console.log(`\nR ${v} alt ${s.cb - s.vt} dom ${s.dom - s.cb} neu ${s.ready - s.dom} lauf ${s.end - s.ready} stil ${style} weg ${removed}`);
});
