// Tiefe und Bewegung der Übersichtsseiten (Entscheidung Lukas 18. 12. 2026, Vorschau „Tiefe und Bewegung“: Tiefe 3,
// Eingang B, Scrollen 3; Konzept docs/konzepte/animationen.md Abschnitt 17). Revidiert F2 c: Auf den Seiten in
// DEPTH_PATHS folgt Bewegung dem Scrollen (Parallaxe des Fotos, Kopf blendet weg, Blöcke wachsen herein). Einheit,
// Sheets und Formulare bleiben ohne Eingangs- und Scroll-Bewegung (Fehltipps beim Abhaken, springende Felder über der
// Tastatur). „Bewegung reduzieren“ = nichts davon. Animiert nur transform, opacity und stroke-dashoffset.

import { reducedMotion, play, EASE_OUT } from './motion.js';
import { normPath } from './nav.js';
import { SETTINGS_PAGES } from './settingsRoutes.js';

/** Seiten mit Eingang B und Scrollen 3 (alles andere bekommt nur die Tiefe über die Tokens). Trainingsprofil und
 *  Sicherheit liest man meist nur (Lukas 18. 12., Felder darin stehen still); übrige Formulare bleiben draußen. */
export const DEPTH_PATHS = [
	'/', '/plan', '/plan/uebungen', '/verlauf', '/koerper', '/koerper/fotos', '/einstellungen',
	'/einstellungen/bildnachweise', '/einstellungen/training', '/einstellungen/sicherheit', ...SETTINGS_PAGES, '/datenschutz', '/ueber', '/ueber/lizenzen'
];
/** Diagramme zeichnen sich und Kennzahlen zählen hoch, sobald sie ins Bild kommen (Lukas 18. 12.: nur im Verlauf). */
export const DRAW_PATHS = ['/verlauf'];

export const depthOn = (path) => DEPTH_PATHS.includes(normPath(path || '/'));
export const drawOn = (path) => DRAW_PATHS.includes(normPath(path || '/'));

// Scrollen 3 (G): ein Block steigt über RISE px von unten herein (SHIFT_MAX px tiefer, Deckkraft ab OPACITY_MIN). Ohne
// Verkleinern: ein kleinerer Block hätte Knöpfe unter 44 px (gerendert gemessen, ui.spec.js). Das Foto der Heute-Karte gleitet mit PARALLAX der Scrollstrecke, höchstens
// PARALLAX_MAX seiner Höhe; der Kopf einer Tab-Seite steigt mit HEAD_SHIFT und ist nach HEAD_FADE px weg.
export const RISE = 220;
export const OPACITY_MIN = 0.4;
export const SHIFT_MAX = 24;
export const PARALLAX = 0.3;
export const PARALLAX_MAX = 0.08;
export const HEAD_SHIFT = 0.3;
export const HEAD_FADE = 110;

const clamp01 = (v) => Math.max(0, Math.min(1, v));

/** Anteil, mit dem ein Block hereingewachsen ist: 0 an der Unterkante des Sichtbereichs, 1 nach `rise` px. */
export const scrollProgress = (top, bottom, rise = RISE) => (rise <= 0 ? 1 : clamp01((bottom - top) / rise));

/** Steigstrecke eines Blocks: kürzer, wenn er am Seitenende nicht mehr RISE px über die Unterkante kommt (sonst bliebe er blass). */
export const riseFor = (top, bottom, maxScroll) => Math.min(RISE, bottom - (top - Math.max(0, maxScroll)));

/** Lage eines Blocks bei Anteil p; bei 1 nichts (kein Stapelkontext, kein Unterschied zu heute). */
export function blockStyle(p) {
	if (p >= 1) return { transform: '', opacity: '' };
	return { transform: `translateY(${((1 - p) * SHIFT_MAX).toFixed(1)}px)`, opacity: (OPACITY_MIN + (1 - OPACITY_MIN) * p).toFixed(3) };
}

/** Foto der Heute-Karte: gleitet langsamer, wächst so weit mit, dass oben nie eine Lücke entsteht. */
export function parallaxStyle(scrollY, h) {
	if (scrollY <= 0 || !h) return '';
	const t = Math.min(scrollY * PARALLAX, h * PARALLAX_MAX);
	return `translateY(${t.toFixed(1)}px) scale(${(1 + (2.5 * t) / h).toFixed(4)})`;
}

/** Kopf einer Tab-Seite (nicht bei Unterseiten: der Zurück-Knopf bleibt sichtbar und bedienbar). */
export function headStyle(scrollY) {
	if (scrollY <= 0) return { transform: '', opacity: '', pointerEvents: '' };
	const y = Math.min(scrollY, HEAD_FADE);
	const o = clamp01(1 - y / HEAD_FADE);
	// ganz ausgeblendet nicht mehr antippbar (Nachtragen, Melden im Kopf)
	return { transform: `translateY(${(-y * HEAD_SHIFT).toFixed(1)}px)`, opacity: o.toFixed(3), pointerEvents: o === 0 ? 'none' : '' };
}

/** Zahl am Anfang eines Kennzahl-Texts (de-AT: „1.234“, „62,5“); null ohne Zahl. */
export function parseCount(text) {
	const m = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?/.exec(String(text ?? '').trim());
	if (!m) return null;
	const digits = m[2]?.length ?? 0;
	return { value: Number(m[1].replace(/\./g, '') + (digits ? `.${m[2]}` : '')), digits, rest: String(text).trim().slice(m[0].length) };
}
export const formatCount = (v, digits) => v.toLocaleString('de-AT', { minimumFractionDigits: digits, maximumFractionDigits: digits });

// ---- DOM ----

const WRAP = /(^|\s)(tl-cols|tl-col)(\s|$)/;
const UNIT = '.card, [data-slot="card"], .tl-acc, .tl-hero, .tl-kpi, ul, ol';
// Formulare (und Blöcke mit Feldern) bleiben stehen: Felder dürfen über der Tastatur nicht wandern. `[data-depth-still]`
// hält eine ganze Formularseite still (Anmeldung auf „/“): sonst blieben die Links unter dem Formular blass, weil die
// Seite kaum scrollt (Landkarte 19. 12. 2026).
const SKIP = '.tl-page-head, .tl-mini-bar, script, style, template, [hidden], [aria-hidden="true"], .tl-stage, form, [data-depth-still]';
const FIELDS = ':has(input:not([type="checkbox"]):not([type="radio"]), select, textarea)';
// :has fehlt vor Safari 15.4: dort wirft matches, dann zählt nur SKIP
const hasFields = (el) => { try { return el.matches(FIELDS); } catch { return false; } };

/** Blöcke einer Seite: Kinder von main, durch Hüllen (tl-cols, section, display: contents) hindurch. */
export function findBlocks(main, win = globalThis) {
	const out = [];
	const walk = (el) => {
		for (const c of el.children) {
			if (c.matches(SKIP)) continue;
			const cs = win.getComputedStyle?.(c);
			if (cs && (cs.position === 'fixed' || cs.position === 'sticky')) continue;
			// Hüllen auflösen; eine große Hülle ohne Kartenform (z. B. Reiterinhalt im Verlauf) in ihre Teile zerlegen
			const big = c.children.length > 0 && !c.matches(UNIT) && c.getBoundingClientRect().height > (win.innerHeight || 800) * 0.8;
			if (WRAP.test(c.className?.baseVal ?? c.className ?? '') || c.tagName === 'SECTION' || cs?.display === 'contents' || big) walk(c);
			else if (!hasFields(c)) out.push(c);
		}
	};
	walk(main);
	return out;
}

const visited = new Set();
/** Eingang B nur beim ersten Öffnen einer Seite nach dem App-Start (nicht bei jedem Tab-Wechsel, E7 b). */
export const firstVisit = (path) => { const p = normPath(path || '/'); if (visited.has(p)) return false; visited.add(p); return true; };
export const resetVisits = () => visited.clear();

/** Wartet, bis die Startanimation ausblendet (Klasse o) bzw. weg ist. */
function afterIntro(doc, run) {
	const h = doc.documentElement;
	const busy = () => { const e = doc.getElementById('tl-intro'); return h.hasAttribute('data-intro') && e && !e.classList.contains('o'); };
	if (!busy()) { run(); return () => {}; }
	const mo = new MutationObserver(() => { if (!busy()) { mo.disconnect(); run(); } });
	mo.observe(h, { attributes: true, subtree: true, attributeFilter: ['class', 'data-intro'], childList: true });
	return () => mo.disconnect();
}

/** Wartet, bis das Ladegerüst der Seite weg ist (höchstens BUSY_MAX_MS, dann `late`). */
export const BUSY_MAX_MS = 900;
const BUSY = '[aria-busy="true"], .tl-skeleton, .tl-skel';
function whenLoaded(main, win, run, alive) {
	const t0 = Date.now();
	const check = () => {
		if (!main.isConnected || !alive()) return;
		if (!main.querySelector(BUSY)) { win.requestAnimationFrame(() => run(false)); return; }
		if (Date.now() - t0 > BUSY_MAX_MS) { run(true); return; }
		setTimeout(check, 50);
	};
	check();
}

const inView = (el, vh) => { const r = el.getBoundingClientRect(); return r.top < vh && r.bottom > 0; };
const LEAD = '.tl-hero, .tl-kpis, .kpis, [data-depth-lead]';

/** Eingang B (ohne Verkleinern, sonst wären Knöpfe kurz unter 44 bzw. 48 px): zuerst die Hauptkarte (Heute-Karte, sonst Kennzahlen, sonst der erste Block), ihr Inhalt steigt nacheinander
 *  auf, die Hauptaktion federt; der Rest blendet danach nur ein. */
export function entrance(blocks, vh, draw) {
	const shown = blocks.filter((b) => inView(b, vh));
	if (!shown.length) return;
	const lead = shown.find((b) => b.matches(LEAD) || b.querySelector(LEAD)) ?? shown[0];
	const leadEl = lead.matches(LEAD) ? lead : (lead.querySelector('.tl-hero') ?? lead);
	play(leadEl, [{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 440, easing: EASE_OUT, fill: 'backwards', id: 'depth-entry' });
	const steps = leadEl.querySelector('[data-slot="card-content"]')?.children ?? [];
	[...steps].slice(0, 6).forEach((s, i) => play(s, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 340, delay: 140 + i * 70, easing: EASE_OUT, fill: 'backwards', id: 'depth-entry' }));
	const go = leadEl.querySelector('.primary, [data-variant="default"]');
	if (go) play(go, [{ transform: 'translateY(8px)' }, { transform: 'none' }], { duration: 420, delay: 360, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)', fill: 'backwards', id: 'depth-entry' });
	for (const b of shown) {
		if (b === lead) continue;
		play(b, [{ opacity: 0 }, { opacity: 1 }], { duration: 280, delay: 300, easing: EASE_OUT, fill: 'backwards', id: 'depth-entry' });
	}
	if (draw) for (const b of shown) drawBlock(b, b === lead ? 60 : 380);
}

/** Zeichnen und Zählen: Linien zeichnen sich, Säulen wachsen, Kennzahlen zählen hoch. */
export function drawBlock(block, delay = 0) {
	for (const line of block.querySelectorAll('.chart svg path.line')) {
		line.getAnimations?.().forEach((a) => a.cancel()); // eigenes Zeichnen des Diagramms nicht doppelt
		play(line, [{ strokeDasharray: '1', strokeDashoffset: 1 }, { strokeDasharray: '1', strokeDashoffset: 0 }], { duration: 800, delay, easing: EASE_OUT, fill: 'backwards', id: 'depth-draw' });
	}
	[...block.querySelectorAll('svg path.z2, svg rect[x]:not(.hl):not(.hatch-bg)')].forEach((bar, i) => {
		bar.style.transformBox = 'fill-box';
		bar.style.transformOrigin = '50% 100%';
		play(bar, [{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 560, delay: delay + Math.min(i, 12) * 40, easing: EASE_OUT, fill: 'backwards', id: 'depth-draw' });
	});
	[...block.querySelectorAll('.tl-kpi-value')].forEach((el, i) => countText(el, delay + i * 40));
}

function countText(el, delay) {
	const node = el.firstChild;
	if (!node || node.nodeType !== 3 || typeof requestAnimationFrame !== 'function') return;
	const orig = node.data, c = parseCount(orig);
	if (!c || c.value === 0) return;
	el.dataset.counted = '';
	const lead = orig.slice(0, orig.indexOf(orig.trim()));
	let start = 0, last = orig;
	const step = (now) => {
		// Hat Svelte den Wert inzwischen neu gesetzt, gilt seiner (nie die alte Zahl zurückschreiben)
		if (node.data !== last) return;
		start ||= now + delay;
		const t = (now - start) / 700;
		if (t >= 1 || !node.isConnected) { node.data = orig; return; }
		const v = c.value * (1 - Math.pow(1 - Math.max(0, t), 3));
		node.data = last = lead + formatCount(c.digits ? v : Math.round(v), c.digits) + c.rest;
		requestAnimationFrame(step);
	};
	requestAnimationFrame(step);
}

const PHOTO = '.hero-photo img, .tl-hero img, .login-photo';

/** Bühne: das Foto der Seite unscharf als Licht hinter dem Kopf (nur, wo die Seite ein Foto zeigt). */
function stage(main, doc) {
	const img = main.querySelector(PHOTO);
	const old = main.querySelector(':scope > .tl-stage');
	if (!img?.currentSrc && !img?.src) { old?.remove(); return; }
	const src = img.currentSrc || img.src;
	// die Anmeldeseite zeichnet ihre Bühne selbst (gleiches Foto, ohne späte Kopie)
	if (old && (old.dataset.src === src || old.querySelector('img')?.src === src)) return;
	old?.remove();
	const box = doc.createElement('div');
	box.className = "tl-stage";
	box.setAttribute('aria-hidden', 'true');
	box.dataset.src = src;
	const pic = doc.createElement('img');
	pic.src = src;
	pic.alt = '';
	pic.decoding = 'async';
	box.append(pic);
	main.prepend(box);
}

/**
 * Hängt Tiefe und Bewegung an die Seite `path` (aus afterNavigate im Layout). Gibt das Aufräumen zurück.
 * Bühne gilt immer auf DEPTH_PATHS; Eingang und Scrollen nur ohne „Bewegung reduzieren“.
 */
export function attachDepth(path, doc = globalThis.document) {
	const win = doc?.defaultView;
	const main = doc?.querySelector('main');
	if (!main || !win || !depthOn(path)) return () => {};
	main.dataset.depth = '';
	const draw = drawOn(path);
	const still = reducedMotion();
	let blocks = [], tops = [], rises = [], raf = 0, alive = true, stopIntro = () => {};
	const drawn = new WeakSet();
	let edge = null, photo = null, photoH = 0; // von `scan` gemessen
	const head = main.querySelector('.tl-page-head:not(.tl-page-head--sub)');

	// Unterkante: über der Tab-Leiste bzw. Hinweisleiste, nicht hinter ihr
	const bottom = () => {
		const bar = doc.querySelector('nav.tabbar');
		const r = bar?.getBoundingClientRect();
		return r && r.top > win.innerHeight / 2 ? r.top : win.innerHeight;
	};
	const frame = () => {
		raf = 0;
		// Nur rechnen und schreiben (Code-Review 23. 12. 2026, BAUST-14): Unterkante, Foto und Fotohöhe misst `scan`
		// (läuft bei jeder Größen- und Inhaltsänderung). Vorher suchte jeder Scroll-Frame im DOM und las nach dem Schreiben
		// der Blöcke die Fotohöhe, was das Layout mitten im Frame neu berechnen ließ.
		const y = win.scrollY, vh = edge ?? bottom();
		blocks.forEach((b, i) => {
			// Fokus darin (Tastatur, Anker): voll da, nichts verschoben
			const p = b.matches(':focus-within, :target') ? 1 : scrollProgress(tops[i] - y, vh, rises[i]);
			const s = blockStyle(p);
			b.style.transform = s.transform;
			b.style.opacity = s.opacity;
			if (draw && p > 0.4 && !drawn.has(b)) { drawn.add(b); drawBlock(b, 0); }
		});
		if (photo?.isConnected) photo.style.transform = parallaxStyle(y, photoH);
		if (head) { const s = headStyle(y); head.style.transform = s.transform; head.style.opacity = s.opacity; head.style.pointerEvents = s.pointerEvents; }
	};
	const queue = () => { if (!raf) raf = win.requestAnimationFrame(frame); };

	// Lage ohne eigene Verschiebung messen (transform kurz weg, im selben Schritt wieder gesetzt: kein Bild dazwischen)
	const scan = () => {
		stage(main, doc);
		if (still) return;
		for (const b of blocks) { b.style.transform = ''; b.style.opacity = ''; }
		blocks = findBlocks(main, win);
		edge = bottom();
		photo = main.querySelector('.hero-photo img, .tl-hero img');
		photoH = photo ? photo.parentElement?.clientHeight || photo.clientHeight : 0;
		const y = win.scrollY, vh = edge;
		const maxScroll = doc.documentElement.scrollHeight - win.innerHeight;
		tops = blocks.map((b) => { b.style.transform = ''; return b.getBoundingClientRect().top + y; });
		rises = tops.map((t) => riseFor(t, vh, maxScroll));
		frame();
	};

	let mt = 0;
	const later = () => { clearTimeout(mt); mt = setTimeout(scan, 80); };
	const mo = new win.MutationObserver(later);
	mo.observe(main, { childList: true, subtree: true });
	// Höhe ändert sich ohne neue Knoten (Akkordeon auf/zu, Bilder geladen): neu messen
	const ro = typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(later) : null;
	ro?.observe(main);
	// Diagramme in zugeklappten Bereichen zeichnen, sobald man sie aufklappt (toggle steigt nicht auf: capture)
	const opened = (e) => {
		const d = e.target;
		if (!draw || !d?.open || drawn.has(d)) return;
		drawn.add(d);
		win.requestAnimationFrame(() => drawBlock(d, 0));
	};
	if (!still) {
		main.addEventListener('toggle', opened, true);
		main.addEventListener('focusin', queue);
	}
	scan();
	if (!still) {
		// Schon sichtbare Blöcke zeichnen nicht noch einmal (der Eingang bzw. das Diagramm selbst zeichnet sie).
		for (const b of blocks) if (inView(b, win.innerHeight)) drawn.add(b);
		if (firstVisit(path)) stopIntro = afterIntro(doc, () => whenLoaded(main, win, (late) => {
			// Lädt die Seite länger als BUSY_MAX_MS, steht sie schon da: dann kein Eingang mehr (sonst blinkte sie)
			if (!alive || late || win.scrollY > 40) return;
			scan();
			for (const b of blocks) if (inView(b, win.innerHeight)) drawn.add(b);
			entrance(blocks, win.innerHeight, draw);
		}, () => alive));
		win.addEventListener('scroll', queue, { passive: true });
		win.addEventListener('resize', later, { passive: true });
	}
	return () => {
		alive = false;
		for (const b of blocks) { b.style.transform = ''; b.style.opacity = ''; }
		if (head) { head.style.transform = ''; head.style.opacity = ''; head.style.pointerEvents = ''; }
		stopIntro();
		mo.disconnect();
		ro?.disconnect();
		main.removeEventListener('focusin', queue);
		main.removeEventListener('toggle', opened, true);
		clearTimeout(mt);
		if (raf) win.cancelAnimationFrame(raf);
		win.removeEventListener('scroll', queue);
		win.removeEventListener('resize', later);
	};
}
