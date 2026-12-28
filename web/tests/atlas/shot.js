import { mkdirSync, appendFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

const ROOT = 'build-stats/atlas';

/** Wartet, bis keine Animation mehr läuft (Sheets, Eingang, Tiefe). Der Restzeit-Balken eines Hinweises zählt nicht: danach wäre der Hinweis weg. */
export async function still(page) {
	await page.waitForTimeout(150);
	await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running' || /undo-left/.test(a.animationName || '') || a.effect?.getTiming().iterations === Infinity), null, { timeout: 5000 }).catch(() => {});
}

/**
 * Ein Bild der Landkarte. id: eindeutig je Bereich (kebab-case), art: Seite | Zustand | Sheet | Rückfrage | Menü | Popup | Hinweis | Akkordeon.
 * route: Pfad der Seite; quelle: Datei unter web/src; ausloeser: wie man hinkommt (sichtbarer Text der Knöpfe).
 * full: ganze Seite statt nur erstem Blick, aufgenommen in einem Fenster von der Höhe der Seite: sonst wären Blöcke, die erst
 * beim Scrollen erscheinen (depth.js), noch blass und feste Leisten lägen mitten im Bild. Eine Ansicht `…-ganz`, die ohnehin
 * auf den Bildschirm passt, entfällt.
 */
export async function shot(page, testInfo, { bereich, id, titel, art, route, quelle, ausloeser = '', full = false }) {
	await still(page);
	const mode = testInfo.project.name;
	const file = join(ROOT, mode, bereich, `${id}.png`);
	const size = page.viewportSize();
	const tall = full ? await page.evaluate(() => document.documentElement.scrollHeight) : 0;
	if (id.endsWith('-ganz') && tall <= size.height + 8) return;
	mkdirSync(dirname(file), { recursive: true });
	const at = full ? await page.evaluate(() => scrollY) : 0;
	if (tall > size.height) {
		await page.setViewportSize({ width: size.width, height: tall });
		await page.waitForTimeout(700);
		await still(page);
	}
	await page.screenshot({ path: file, fullPage: full, animations: 'disabled', caret: 'hide' });
	if (tall > size.height) {
		await page.setViewportSize(size);
		await page.evaluate((y) => scrollTo(0, y), at);
		await still(page);
	}
	const line = { bereich, id, titel, art, route, quelle, ausloeser, full, png: `${bereich}/${id}.png` };
	appendFileSync(join(ROOT, mode, 'manifest.jsonl'), JSON.stringify(line) + '\n');
	// Ausschnitte nur aus Handy-Ansichten: die Karten der Bausteine zeigen die App am iPhone
	if (process.env.ATLAS_PARTS && page.viewportSize().width <= 500) await parts(page, testInfo, { bereich, id, titel });
	if (process.env.ATLAS_DOM) writeFileSync(file.replace(/\.png$/, '.json'), JSON.stringify(await domDump(page)));
}

/**
 * Aufbau der Ansicht als Daten (nur mit ATLAS_DOM=1): je Element Tag, Klassen ohne Svelte-Kennung, Lage und Größe im
 * Layout (ohne Transformation) und alle berechneten Stile. Für den Vergleich vor und nach einem Umbau, der nichts
 * Sichtbares ändern soll: Bilder rauschen an Uhr, Ring und Balken, der Aufbau nicht. Ziffern im Text werden zu „#“.
 */
async function domDump(page) {
	return page.evaluate(() => {
		const SKIP = /^(transform|transition|animation|will-change|stroke-dash|perspective-origin|transform-origin|d$|cx$|cy$|r$|x$|y$|scroll-timeline|view-timeline|offset-)/;
		const styles = [];
		const index = new Map();
		const styleId = (cs) => {
			const parts = [];
			for (const k of cs) if (!SKIP.test(k)) parts.push(`${k}:${cs.getPropertyValue(k)}`);
			const key = parts.join(';');
			if (!index.has(key)) { index.set(key, styles.length); styles.push(key); }
			return index.get(key);
		};
		const els = [];
		const walk = (el, depth) => {
			if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') return;
			const cs = getComputedStyle(el);
			const cls = [...el.classList].filter((c) => !/^(svelte-|s-)[\w-]+$/.test(c)).sort().join('.');
			const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent.trim()).filter(Boolean).join(' ').replace(/\d/g, '#');
			const row = { d: depth, t: el.tagName.toLowerCase(), c: cls, s: styleId(cs) };
			if (el instanceof HTMLElement) row.b = [el.offsetLeft, el.offsetTop, el.offsetWidth, el.offsetHeight];
			if (own) row.x = own;
			for (const ps of ['::before', '::after']) {
				const p = getComputedStyle(el, ps);
				if (p.content && p.content !== 'none' && p.content !== 'normal') row[ps] = styleId(p);
			}
			els.push(row);
			if (cs.display === 'none') return;
			for (const ch of el.children) walk(ch, depth + 1);
		};
		walk(document.body, 0);
		return { els, styles };
	});
}

/**
 * Bausteine der Ansicht ausschneiden (nur mit ATLAS_PARTS=1 gegen `vite dev`, das `__svelte_meta` setzt):
 * jedes sichtbare oberste Element einer Komponente aus src/lib, höchstens 3 je Baustein und Ansicht.
 * Ausgabe build-stats/atlas/<modus>/teile/<Baustein>/<bereich>__<id>__<n>.png, Register teile.jsonl.
 */
async function parts(page, testInfo, { bereich, id, titel }) {
	const found = await page.evaluate(() => {
		const fileOf = (el) => el?.__svelte_meta?.loc?.file || '';
		const re = /src\/lib\/(?:components\/ui\/([\w-]+)\/|start\/)?([\w-]+)\.svelte$/;
		const groups = new Map();
		for (const el of document.querySelectorAll('body *')) {
			const f = fileOf(el);
			const m = f.match(re);
			if (!m) continue;
			let p = el.parentElement;
			while (p && !p.__svelte_meta) p = p.parentElement;
			if (p && fileOf(p) === f) continue;
			// Mehrere oberste Elemente einer Komponente (Fragment) unter demselben Elternelement = ein Baustein;
			// kehrt eine Stelle im Quelltext wieder, beginnt die nächste Instanz (Listen gleicher Bausteine)
			const loc = `${el.__svelte_meta.loc.line}:${el.__svelte_meta.loc.column}`;
			const byParent = groups.get(el.parentElement) || new Map();
			groups.set(el.parentElement, byParent);
			const list = byParent.get(f) || [];
			byParent.set(f, list);
			let g = list.at(-1);
			if (!g || g.locs.has(loc)) list.push((g = { f, m, els: [], locs: new Set() }));
			g.locs.add(loc);
			g.els.push(el);
		}
		const out = [];
		for (const byParent of groups.values()) for (const list of byParent.values()) for (const { f, m, els } of list) {
			const rs = els.map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0 && r.height > 0);
			if (!rs.length) continue;
			const r = { left: Math.min(...rs.map((q) => q.left)), top: Math.min(...rs.map((q) => q.top)), right: Math.max(...rs.map((q) => q.right)), bottom: Math.max(...rs.map((q) => q.bottom)) };
			const w = r.right - r.left, h = r.bottom - r.top;
			if (w < 8 || h < 8) continue;
			const top = Math.max(r.top, 0), bottom = Math.min(r.bottom, innerHeight), left = Math.max(r.left, 0), right = Math.min(r.right, innerWidth);
			if (bottom - top < 8 || right - left < 8) continue;
			if (bottom - top < Math.min(h, innerHeight) * 0.6) continue;
			if (els.every((el) => { const cs = getComputedStyle(el); return cs.visibility === 'hidden' || Number(cs.opacity) === 0; })) continue;
			const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
			// Trifft die Mitte ein Kind-Baustein neben den eigenen Elementen oder liegt Deko ohne Zeiger (Foto hinter dem Titel) darunter,
			// genügt das gemeinsame Elternelement, solange es nicht body ist (sonst zählte auch Verdecktes unter einem Sheet)
			const par = els[0].parentElement;
			const inParent = par && par !== document.body && par.contains(hit);
			if (!hit || !(els.some((el) => el === hit || el.contains(hit)) || inParent)) continue;
			const name = m[1] ? `ui-${m[2] === m[1] ? m[1] : m[2]}` : m[2];
			const text = els.map((el) => el.innerText || el.getAttribute('aria-label') || '').join(' ').replace(/\s+/g, ' ').trim().slice(0, 100);
			out.push({ name, file: f.replace(/^.*?src\//, 'src/'), x: left, y: top, w: right - left, h: bottom - top, text });
		}
		return out;
	});
	const mode = testInfo.project.name;
	const per = {};
	for (const p of found) {
		const n = (per[p.name] = (per[p.name] || 0) + 1);
		if (n > 3) continue;
		const pad = 6;
		const clip = { x: Math.max(0, p.x - pad), y: Math.max(0, p.y - pad) };
		clip.width = Math.min(390, p.x + p.w + pad) - clip.x;
		clip.height = Math.min(844, p.y + p.h + pad) - clip.y;
		const rel = join('teile', p.name, `${bereich}__${id}__${n}.png`);
		const file = join(ROOT, mode, rel);
		mkdirSync(dirname(file), { recursive: true });
		await page.screenshot({ path: file, clip, animations: 'disabled', caret: 'hide' }).catch(() => {});
		appendFileSync(join(ROOT, mode, 'teile.jsonl'), JSON.stringify({ ...p, bereich, view: id, titel, n, png: rel }) + '\n');
	}
}
