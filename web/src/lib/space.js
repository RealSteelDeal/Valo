// Raum und Leben (Stufe 2 und 3 von „Tiefe und Bewegung 2“, Lukas 28. 12. 2026; Konzept docs/konzepte/animationen.md 19).
// Nachgeladen wie depth.js. Hier steht, was für alle Seiten gilt: die Seite tritt hinter ein Sheet zurück (b1), Karten
// neigen sich unter dem Finger (b2), Kennzahlen rollen (b4), Reiter und Zeiträume blättern um (b5) und die kurze Folge
// nach dem Öffnen der App (c1–c4). Komponenten rufen nur über `space` (motion.js); fehlt das Modul noch, wechseln sie
// ohne Bewegung. Reduziert: nichts davon. Animiert nur transform, opacity bzw. scale/rotate/translate.

import { reducedMotion, play, moments, space, EASE_OUT, EASE_SHEET, EASE_SPRING } from './motion.js';
import { afterIntro, depthOn, whenLoaded } from './depth.js';

const NARROW = 640; // ab hier schwebt das Sheet, die Seite bleibt stehen
const parts = (v) => (!v || v === 'none' ? [0, 0] : [parseFloat(v.split(' ')[0]) || 0, parseFloat(v.split(' ')[1]) || 0]);

// Solange die Seite selbst bewegt ist, stimmen gemessene Lagen nicht: depth.js wartet und misst danach neu.
function hold(main) {
	main.dataset.hold = String((Number(main.dataset.hold) || 0) + 1);
	return () => {
		const n = Number(main.dataset.hold) - 1;
		if (n > 0) { main.dataset.hold = String(n); return; }
		delete main.dataset.hold;
		main.dispatchEvent(new Event('depth-rescan'));
	};
}

// --- b1 Seite tritt hinter dem Sheet zurück ---
// Ohne Kippen: Auf einer langen Seite käme das untere Ende sonst perspektivisch riesig nach vorn und zöge das Layout breit
export const RECEDE = 'translateY(6px) scale(.928)';
export const RECEDE_MS = 440;
const RADIUS = 22;
let back = null; // { anims, end }
let sheets = 0;

/** Verschiebung, mit der ein festes Element trotz verschobenem Bezug an seinem Platz bleibt (rein). */
export const keepPlace = (own, before, after) => {
	const [x, y] = parts(own);
	return `${(x + before.left - after.left).toFixed(2)}px ${(y + before.top - after.top).toFixed(2)}px`;
};

function build(doc) {
	const win = doc.defaultView;
	const main = doc.querySelector('main');
	if (!main) return null;
	const root = doc.documentElement;
	const vw = root.clientWidth, vh = win.innerHeight;
	const free = hold(main);
	const undo = [];
	const set = (el, styles) => {
		const old = Object.fromEntries(Object.keys(styles).map((k) => [k, el.style[k]]));
		Object.assign(el.style, styles);
		undo.push(() => Object.assign(el.style, old));
	};
	// `transform` an main macht main zum Bezug seiner festen Leisten: ihre Lage vorher merken und danach ausgleichen
	const fixed = [...main.querySelectorAll('*')].filter((e) => e instanceof win.HTMLElement && win.getComputedStyle(e).position === 'fixed');
	const before = fixed.map((e) => e.getBoundingClientRect());
	const anims = [];
	const push = (el, clip) => {
		const r = el.getBoundingClientRect();
		set(el, { transformOrigin: `${vw / 2 - r.left}px ${vh / 2 - r.top}px`, ...(clip ? { clipPath: clip(r) } : {}) });
		anims.push(el.animate([{ transform: 'translateY(0) scale(1)' }, { transform: RECEDE }], { duration: RECEDE_MS, easing: EASE_SHEET, fill: 'both', id: 'depth-recede' }));
	};
	const pane = doc.createElement('div');
	pane.className = 'recede-pane';
	pane.setAttribute('aria-hidden', 'true');
	pane.style.backgroundPosition = `50% ${-win.scrollY}px`;
	doc.body.append(pane);
	root.dataset.recede = '';
	push(pane);
	push(main, (r) => `inset(${-r.top}px ${r.right - vw}px ${r.bottom - vh}px ${-r.left}px round ${RADIUS}px)`);
	const head = main.previousElementSibling;
	if (head?.tagName === 'HEADER') push(head, () => `inset(0 0 -20px 0 round ${RADIUS}px ${RADIUS}px 0 0)`);
	const bar = doc.querySelector('nav.tabbar');
	if (bar) push(bar, () => `inset(-40px 0 0 0 round 0 0 ${RADIUS}px ${RADIUS}px)`);
	fixed.forEach((e, i) => set(e, { translate: keepPlace(win.getComputedStyle(e).translate, before[i], e.getBoundingClientRect()) }));

	let done = false;
	const end = () => {
		if (done) return;
		done = true;
		mo.disconnect();
		win.removeEventListener('resize', end);
		for (const a of anims) a.cancel();
		for (const f of undo.reverse()) f();
		pane.remove();
		delete root.dataset.recede;
		if (back?.end === end) back = null;
		free();
	};
	// Kommt inzwischen etwas Festes dazu (Pause, Rückgängig-Hinweis), steht die Seite sofort wieder gerade
	const mo = new win.MutationObserver((list) => {
		for (const m of list) for (const n of m.addedNodes) {
			if (n instanceof win.HTMLElement && [n, ...n.querySelectorAll('*')].some((e) => win.getComputedStyle(e).position === 'fixed')) { end(); return; }
		}
	});
	mo.observe(main, { childList: true, subtree: true });
	win.addEventListener('resize', end);
	return { anims, end, main };
}

/** Ein Sheet geht auf; gibt das Zurücknehmen beim Schließen zurück (umkehrbar mitten in der Bewegung). */
export function recede(doc = document) {
	if (reducedMotion() || doc.defaultView.innerWidth >= NARROW || typeof doc.body.animate !== 'function') return () => {};
	sheets++;
	if (back && !back.main.isConnected) back.end();
	if (back) for (const a of back.anims) { a.updatePlaybackRate(1); a.play(); }
	else back = build(doc);
	let open = true;
	return () => {
		if (!open) return;
		open = false;
		sheets--;
		const b = back;
		if (sheets || !b) return;
		if (!b.main.isConnected) { b.end(); return; }
		for (const a of b.anims) { a.updatePlaybackRate(-1.3); a.play(); }
		b.anims[0].finished.then(() => { if (!sheets) b.end(); }, () => {});
	};
}

// --- b5 Umblättern ---
export const TURN_MS = 300;
/** Element kommt aus der Richtung `dir` herein wie eine Seite, die umgeblättert wird. Gibt die Animation zurück. */
export function turn(el, dir = 1) {
	if (!el || reducedMotion() || typeof el.animate !== 'function') return null;
	const main = el.closest('main');
	const free = main ? hold(main) : () => {};
	const origin = dir > 0 ? '0 40vh' : '100% 40vh';
	const a = el.animate([
		{ transform: `perspective(1100px) translateX(${dir * 36}px) rotateY(${dir * 34}deg)`, opacity: 0.15, transformOrigin: origin },
		{ transform: 'perspective(1100px) translateX(0) rotateY(0)', opacity: 1, transformOrigin: origin }
	], { duration: TURN_MS, easing: EASE_OUT, id: 'depth-turn' });
	a.finished.then(free, free);
	return a;
}

// --- b2 Neigen unter dem Finger ---
const TILT = '.today-card, .tl-hero, button.tl-kpi-cell, .gtile, .tile';
const STILL = 'input, select, textarea, [data-grip], .grip, [role="slider"]';
const clampHalf = (v) => Math.max(-0.5, Math.min(0.5, v));
/** Neigung für einen Punkt (−0,5 … 0,5 je Achse); breite Karten 4°, kleine 9° je halbe Seite (G). */
export const tiltOf = (x, y, w) => {
	const k = w > 250 ? 4 : 9;
	return `perspective(800px) rotateX(${(0 - clampHalf(y) * k * 2).toFixed(2)}deg) rotateY(${(clampHalf(x) * k * 2).toFixed(2)}deg)`;
};
function installTilt(doc) {
	const win = doc.defaultView;
	let held = null, raf = 0;
	const lean = (ms) => {
		const { el, r, spot } = held;
		const x = clampHalf((held.x - r.left) / r.width - 0.5), y = clampHalf((held.y - r.top) / r.height - 0.5);
		const from = win.getComputedStyle(el).transform;
		held.anim?.cancel();
		held.anim = el.animate([{ transform: from }, { transform: tiltOf(x, y, r.width) }], { duration: ms, easing: EASE_OUT, fill: 'forwards', id: 'depth-tilt' });
		spot.style.setProperty('--gx', `${((x + 0.5) * 100).toFixed(1)}%`);
		spot.style.setProperty('--gy', `${((y + 0.5) * 100).toFixed(1)}%`);
	};
	const down = (e) => {
		if (held || !e.isPrimary || e.button > 0 || reducedMotion()) return;
		const el = e.target.closest?.(TILT);
		// In der Einheit bewegt sich nur, was dort eine eigene Rückmeldung hat; Felder und Griffe wandern nie unter dem Finger
		if (!el || el.closest('main.focus') || e.target.closest(STILL)) return;
		const spot = doc.createElement('span');
		spot.className = 'tilt-spot';
		spot.dataset.fxnode = '';
		spot.setAttribute('aria-hidden', 'true');
		el.classList.add("tl-tilt");
		el.append(spot);
		play(spot, [{ opacity: 0 }, { opacity: 1 }], { duration: 160, fill: 'forwards' });
		held = { el, spot, r: el.getBoundingClientRect(), id: e.pointerId, x: e.clientX, y: e.clientY, anim: null };
		lean(120);
	};
	const move = (e) => {
		if (!held || e.pointerId !== held.id) return;
		held.x = e.clientX;
		held.y = e.clientY;
		raf ||= win.requestAnimationFrame(() => { raf = 0; if (held) lean(60); });
	};
	const up = (e) => {
		if (!held || e.pointerId !== held.id) return;
		const { el, spot, anim } = held;
		held = null;
		const from = win.getComputedStyle(el).transform;
		anim?.cancel();
		play(spot, [{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'forwards' });
		const a = el.animate([{ transform: from }, { transform: el.style.transform || 'perspective(800px) rotateX(0) rotateY(0)' }], { duration: 520, easing: EASE_SPRING, id: 'depth-tilt' });
		const end = () => { spot.remove(); if (!el.querySelector(':scope > .tilt-spot')) el.classList.remove("tl-tilt"); };
		a.finished.then(end, end);
	};
	const on = { passive: true, capture: true };
	doc.addEventListener('pointerdown', down, on);
	doc.addEventListener('pointermove', move, on);
	doc.addEventListener('pointerup', up, on);
	doc.addEventListener('pointercancel', up, on);
}

// --- b4 Kennzahlen rollen ---
export const ROLL_MS = 340;
const ROLL_STEP = 25;
/** Ziffernpaare [neu, alt] je Stelle, rechtsbündig verglichen (rein); null, wenn nichts zu rollen ist. */
export function rollPairs(oldText, newText) {
	const a = String(oldText).trim(), b = String(newText).trim();
	if (a === b || !/\d/.test(a) || !/\d/.test(b)) return null;
	const pad = a.padStart(b.length, ' ').slice(-b.length);
	return [...b].map((c, i) => [c, pad[i]]);
}
function roll(el, oldText) {
	el.querySelector(':scope > .roll')?.remove();
	const node = [...el.childNodes].find((n) => n.nodeType === 3 && n.data.trim());
	const list = node && rollPairs(oldText, node.data);
	if (!list) return;
	const doc = el.ownerDocument;
	const box = doc.createElement('span');
	box.className = 'roll';
	box.dataset.fxnode = '';
	box.setAttribute('aria-hidden', 'true');
	el.classList.remove('rolling'); // sonst liest ein schneller zweiter Wechsel „durchsichtig“
	box.style.color = doc.defaultView.getComputedStyle(el).color;
	list.forEach(([now, was], i) => {
		if (now === was) { box.append(now); return; }
		const wheel = doc.createElement('span');
		for (const c of [now, was]) { const d = doc.createElement('i'); d.textContent = c; wheel.append(d); }
		box.append(wheel);
		const o = { duration: ROLL_MS, delay: i * ROLL_STEP, easing: EASE_OUT, fill: 'both' };
		play(wheel.children[0], [{ transform: 'rotateX(90deg) translateZ(.45em)', opacity: 0.2 }, { transform: 'rotateX(0) translateZ(0)', opacity: 1 }], o);
		play(wheel.children[1], [{ transform: 'rotateX(0) translateZ(0)', opacity: 1 }, { transform: 'rotateX(-90deg) translateZ(.45em)', opacity: 0 }], o);
	});
	for (const s of el.querySelectorAll(':scope > small')) box.append(s.cloneNode(true));
	el.classList.add('rolling');
	el.append(box);
	setTimeout(() => { box.remove(); if (!el.querySelector(':scope > .roll')) el.classList.remove('rolling'); }, ROLL_MS + list.length * ROLL_STEP + 20);
}
function installRoll(doc) {
	new MutationObserver((list) => {
		if (reducedMotion()) return;
		const first = new Map(); // je Zahl der Text vor dem ersten Wechsel dieses Takts
		for (const m of list) {
			const el = m.target.parentElement;
			if (el?.matches('.tl-kpi-value') && !('counting' in el.dataset) && !first.has(el)) first.set(el, m.oldValue);
		}
		for (const [el, was] of first) roll(el, was);
	}).observe(doc.body, { subtree: true, characterData: true, characterDataOldValue: true });
}

// --- c1–c4 Einmal nach dem Öffnen der App ---
/** Beginn je Teil in ms nach dem Eingang; alles zusammen steht nach rund 5 s still. */
export const OPENING = { photo: 200, light: 600, today: 2000, icons: 3400 };
export const OPENING_END = 5000;
export const ICONS_MAX = 6;
const LIVE = {
	heart: [{ scale: 1 }, { scale: 1.28 }, { scale: 1 }, { scale: 1.2 }, { scale: 1 }],
	dumb: [{ rotate: '0deg', translate: '0 0' }, { rotate: '-16deg', translate: '0 -4px' }, { rotate: '0deg', translate: '0 0' }, { rotate: '-16deg', translate: '0 -4px' }, { rotate: '0deg', translate: '0 0' }],
	bell: [{ rotate: '0deg' }, { rotate: '18deg' }, { rotate: '-15deg' }, { rotate: '9deg' }, { rotate: '0deg' }],
	spin: [{ rotate: '0deg' }, { rotate: '180deg' }],
	flame: [{ scale: '1 1' }, { scale: '.9 1.16' }, { scale: '1.08 .94' }, { scale: '.95 1.1' }, { scale: '1 1' }],
	hop: [{ translate: '0 0' }, { translate: '0 -6px' }, { translate: '0 0' }, { translate: '0 -3px' }, { translate: '0 0' }]
};
/** Bewegung, die zum Symbol passt (Klasse der Lucide-Zeichnung; rein). */
export const iconKind = (cls = '') => (/heart|activity/.test(cls) ? 'heart' : /dumbbell/.test(cls) ? 'dumb' : /bell/.test(cls) ? 'bell' : /settings|sliders|disc/.test(cls) ? 'spin' : /flame|zap/.test(cls) ? 'flame' : 'hop');

/** Ein Licht zieht einmal über die Fläche (1,3 s). */
export const SHINE_MS = 1300;
export function shine(el, ms = SHINE_MS) {
	if (!el || reducedMotion()) return 0;
	const box = el.ownerDocument.createElement('span');
	box.className = 'glare';
	box.dataset.fxnode = '';
	box.setAttribute('aria-hidden', 'true');
	const ray = el.ownerDocument.createElement('i');
	box.append(ray);
	el.classList.add("tl-tilt");
	el.append(box);
	const a = play(ray, [{ transform: 'translateX(-55%)' }, { transform: 'translateX(55%)' }], { duration: ms, easing: 'ease-in-out', fill: 'both' });
	const end = () => { box.remove(); if (!el.querySelector(':scope > .tilt-spot')) el.classList.remove("tl-tilt"); };
	if (a) a.finished.then(end, end); else end();
	return a ? ms : 0;
}

let opened = false;
/**
 * Folge nach dem Öffnen der App auf der ersten Übersichtsseite, danach nie wieder bis zum nächsten Start: Foto atmet,
 * ein Licht zieht über die Hauptkarte, der heutige Tag pulsiert zweimal, einige Symbole bewegen sich. Ein Seitenwechsel
 * beendet sie. Gibt das Aufräumen zurück.
 */
export function opening(path, doc = document) {
	const win = doc.defaultView, main = doc.querySelector('main');
	if (opened || !main || !depthOn(path) || reducedMotion()) return () => {};
	let alive = true, stopIntro = () => {};
	const timers = [], anims = [], nodes = [];
	const seen = (el) => { const r = el.getBoundingClientRect(); return r.width > 4 && r.top < win.innerHeight - 40 && r.bottom > 40; };
	const all = (sel) => [...main.querySelectorAll(sel)].filter(seen);
	const at = (ms, run) => timers.push(setTimeout(() => { if (alive && main.isConnected && !doc.querySelector('[data-slot="sheet-content"]')) run(); }, ms));
	const add = (el, frames, o) => { const a = play(el, frames, { ...o, id: 'depth-live' }); if (a) anims.push(a); return a; };
	stopIntro = afterIntro(doc, () => whenLoaded(main, win, () => {
		if (!alive) return;
		opened = true;
		at(OPENING.photo, () => add(all('.hero-photo img, .tl-hero img')[0], [{ scale: 1, translate: '0 0' }, { scale: 1.09, translate: '0 -2.5%' }, { scale: 1, translate: '0 0' }], { duration: OPENING_END - OPENING.photo, easing: 'ease-in-out' }));
		at(OPENING.light, () => {
			const due = Date.now();
			// Läuft gerade ein anderes Leuchten (Trainingstag, Woche geschafft), kommt dieses nicht mehr hinterher; jedem
			// späteren Moment weicht es sofort
			let el;
			moments.add({ kind: 'licht', yields: true, play: () => (Date.now() - due < 500 && alive ? shine(el = all('.today-card, .tl-hero, [data-slot="card"], .card')[0]) : 0), end: () => el?.querySelector(':scope > .glare')?.remove() });
		});
		at(OPENING.today, () => {
			const day = all('li.today .dm, li.today .dn')[0];
			if (!day) return;
			for (let i = 0; i < 2; i++) {
				const ring = doc.createElement('span');
				ring.className = 'today-ring';
				ring.dataset.fxnode = '';
				ring.setAttribute('aria-hidden', 'true');
				day.classList.add("tl-tilt");
				day.append(ring);
				nodes.push(ring);
				const a = add(ring, [{ transform: 'scale(1)', opacity: 0.9 }, { transform: 'scale(2)', opacity: 0 }], { duration: 1300, delay: i * 700, fill: 'both' });
				a?.finished.then(() => ring.remove(), () => {});
			}
		});
		at(OPENING.icons, () => all('.ico.md svg, .tl-section-tile svg, .dc-icon svg, .ev .ic svg').slice(0, ICONS_MAX).forEach((s, i) => {
			const kind = iconKind(s.getAttribute('class') || '');
			add(s, LIVE[kind], { duration: kind === 'dumb' ? 1100 : 900, delay: i * 90, easing: 'ease-in-out' });
		}));
	}, () => alive));
	return () => {
		alive = false;
		stopIntro();
		timers.forEach(clearTimeout);
		anims.forEach((a) => a.cancel());
		nodes.forEach((n) => n.remove());
	};
}

let installed = false;
/** Einmal je App-Start: Zuhörer am Dokument und die Aufrufe für die Komponenten. */
export function installSpace(doc = document) {
	if (installed) return;
	installed = true;
	Object.assign(space, { recede, turn });
	if (typeof doc.body.animate !== 'function') return;
	installTilt(doc);
	installRoll(doc);
}
