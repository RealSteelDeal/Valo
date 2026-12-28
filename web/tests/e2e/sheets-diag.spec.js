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
	if (v.includes('tilt')) { const an = Element.prototype.animate; Element.prototype.animate = function (f, o) { const a = an.call(this, f, o); if (/^depth-tilt/.test(o?.id || '')) a.finish(); return a; }; }
};
const CSS = {};
const PARTS = { a: ['base', 'tilt', 'tilt vtblur', 'vtblur', 'secshadow', 'secall'], b: ['base', 'tilt vtblur secall', 'tabshadow', 'dialall', 'level', 'tilt vtblur secall tabshadow dialall level'] };
const VARS = PARTS[process.env.TEIL || 'a'];
for (let i = 0; i < 6; i++) for (const v of VARS) test(`diag ${v} ${i}`, async ({ page }) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.addInitScript(probe, v);
	await mockApi(page);
	await login(page);
	if (CSS[v]) await page.addStyleTag({ content: CSS[v] }).catch(() => page.evaluate((c) => { const s = new CSSStyleSheet(); s.replaceSync(c); document.adoptedStyleSheets = [s]; }, CSS[v]));
	const removed = await page.evaluate((v) => {
		let n = 0;
		const has = (k) => v.split(' ').includes(k);
		const css = [];
		if (has('tilt')) css.push('.tilt-spot{display:none!important}');
		if (has('vtblur')) css.push(':root[data-vt] *{-webkit-backdrop-filter:none!important;backdrop-filter:none!important}');
		if (has('tabshadow')) css.push('nav.tabbar{box-shadow:none!important}');
		if (has('dialall')) css.push('.timer .dial{box-shadow:none!important}');
		if (has('level')) css.push('.level{display:none!important}');
		if (css.length) { const st = new CSSStyleSheet(); st.replaceSync(css.join('')); document.adoptedStyleSheets = [st]; n += css.length; }
		const each = (o, f) => { for (const r of o.cssRules) { if (r.selectorText) f(r); if (r.cssRules) each(r, f); } };
		const edit = (r) => {
			if (!/^:root .*\.secondary/.test(r.selectorText)) return;
			if (has('secshadow') || has('secall')) { r.style.setProperty('box-shadow', 'none'); n++; }
			if (has('secall')) r.style.setProperty('background-image', 'none');
		};
		for (const s of document.styleSheets) { try { each(s, edit); } catch { /* fremd */ } }
		return n;
	}, v);
	await startRoutine(page);
	await page.locator('header.bar').getByRole('button', { name: 'Beenden', exact: true }).waitFor({ timeout: 30000 });
	const s = await page.waitForFunction(() => window.__m.end && window.__m, null, { timeout: 30000 }).then((h) => h.jsonValue());
	// Reiner Stil- und Layoutaufwand der Einheit, ohne Zeichnen
	const style = await page.evaluate(() => { const t = performance.now(); for (let k = 0; k < 10; k++) { document.documentElement.classList.toggle('zz'); document.documentElement.style.setProperty('--zz', k); getComputedStyle(document.querySelector('header.bar')).color; document.body.offsetHeight; } return Math.round((performance.now() - t) / 10); });
	console.log(`\nR ${v.replaceAll(' ', '+')} alt ${s.cb - s.vt} dom ${s.dom - s.cb} neu ${s.ready - s.dom} lauf ${s.end - s.ready} summe ${s.end - s.click} stil ${style} weg ${removed}`);
});
