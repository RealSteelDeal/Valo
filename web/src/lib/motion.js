// Bewegung (Konzept docs/konzepte/animationen.md, Schnitt M1): Helfer und reine Regeln. Bewegung erklärt einen
// Zustandswechsel oder feiert einen seltenen Moment einmal kurz, nie in Schleife (WCAG 2.2.2). Animiert werden nur
// transform und opacity (Zeichnen: stroke-dashoffset, Kreis: clip-path einer View Transition). „Bewegung reduzieren“
// = keine Bewegung: Endzustand sofort, Leuchten höchstens als kurzer Schein ohne Lauflicht. Ohne Unterstützung
// (Web Animations, View Transitions) bleibt alles beim sofortigen Wechsel von heute (Prinzip 10).

import { flip } from 'svelte/animate';
import { normPath, showsTabs, TAB_PATHS, ALIAS_PATHS } from './nav.js';

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Einmalige Web-Animation; ohne Unterstützung null (dann gilt der Endzustand sofort). */
export function play(el, frames, opts) {
	if (!el || typeof el.animate !== 'function') return null;
	try { return el.animate(frames, opts); } catch { return null; }
}

export const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
export const EASE_SHEET = 'cubic-bezier(0.32, 0.72, 0, 1)';
export const EASE_IN_OUT = 'cubic-bezier(0.77, 0, 0.175, 1)';

export const canViewTransition = () => typeof document !== 'undefined' && typeof document.startViewTransition === 'function';

const depth = (p) => p.split('/').filter(Boolean).length;

/**
 * A1 c: Seitenwechsel gleitet wie in iOS (rein). 'fwd' = neue Seite kommt von rechts, 'back' = zurück (Ziel ist eine
 * Tab-Seite oder liegt flacher), null = sofort: zwischen zwei Tab-Seiten (D7 b: nur die Leiste gleitet), bei gleichem
 * Pfad (nur Query), bei popstate (Zurück im Browser, Wischgeste im Safari-Tab: dort bewegt Safari selbst), bei einem
 * Seitenaufruf, der die Seite neu lädt, und ohne View Transitions (vor iOS 18).
 */
export function navTransition({ from, to, type, willUnload = false, supported = true }) {
	if (!supported || willUnload || !from || !to || type === 'popstate') return null;
	// alte Pfade (/einheiten, /auswertung) zählen als „Verlauf“: die Weiterleitung dorthin gleitet nicht (V20 b)
	const a = ALIAS_PATHS[normPath(from)] || normPath(from);
	const b = ALIAS_PATHS[normPath(to)] || normPath(to);
	if (a === b) return null;
	if (TAB_PATHS.includes(a) && TAB_PATHS.includes(b)) return null;
	if (TAB_PATHS.includes(b) || depth(b) < depth(a)) return 'back';
	return 'fwd';
}

/** Bleibt die Tab-Leiste bei diesem Wechsel stehen (beide Seiten zeigen sie)? Dann eigene View-Transition-Ebene. */
export const tabsStay = (from, to) => showsTabs(normPath(from || '')) && showsTabs(normPath(to || ''));

/**
 * A2 c: Listen. Eine entfernte Zeile gleitet nach links hinaus (200 ms), danach schließt sich die Lücke (FLIP 150 ms,
 * erst nach dem Hinausgleiten); Rückgängig fügt sie wieder ein (Gegenrichtung über in-Transition). Reduziert: kein
 * Weg, die Zeile verschwindet, die Liste springt. Nicht in SortList (misst seine Zeilen selbst, wechselt sofort).
 */
export function listOut(_node) {
	if (reducedMotion()) return { duration: 0 };
	return { duration: 200, easing: (t) => t * t, css: (t, u) => `transform: translateX(${-u * 100}%); opacity: ${t}` };
}
export function listIn(_node) {
	if (reducedMotion()) return { duration: 0 };
	return { duration: 200, easing: (t) => 1 - Math.pow(1 - t, 3), css: (t, u) => `transform: translateX(${-u * 100}%); opacity: ${t}` };
}
export const listFlip = (node, rects) => {
	if (reducedMotion()) return { duration: 0 };
	// Lücke schließt sich erst, wenn die entfernte Zeile draußen ist (nach oben rückende Zeilen); Neues schiebt sofort
	const up = rects.to.top < rects.from.top;
	return flip(node, rects, { delay: up ? 200 : 0, duration: 150, easing: (t) => 1 - Math.pow(1 - t, 3) });
};

/**
 * Leuchten einmal (Prinzip 7): Klasse tl-glow mit Ton (primary|ok|error|record) und Dauer; nur die Deckkraft einer
 * Schattenebene ändert sich. Reduziert: kurzer Schein (CSS kürzt auf 400 ms). Gibt eine Aufräumfunktion zurück.
 */
export function glowOnce(el, { tone = 'primary', ms = 900 } = {}) {
	if (!el?.classList) return () => {};
	const cls = ["tl-glow", "tl-glow--" + tone]; // doppelte Anführungszeichen: Klassen, kein Speicher (storageInfo.test.js)
	el.classList.remove(...cls);
	void el.offsetWidth; // neu starten, falls es gerade noch leuchtet
	el.style.setProperty('--glow-ms', `${ms}ms`);
	el.classList.add(...cls);
	const t = setTimeout(() => el.classList.remove(...cls), ms + 50);
	return () => { clearTimeout(t); el.classList.remove(...cls); };
}

/**
 * Action: leuchtet einmal, wenn `on` von falsch zu wahr wechselt (nie beim ersten Stand). Für D14 b (Gurt verbunden),
 * D13 b (Chip gewählt), D2 b (Knopf bereit, ab M3). Parameter: { on, tone, ms } oder ein Bool.
 */
export function glowWhen(node, param) {
	const opts = (p) => (typeof p === 'object' && p ? p : { on: p });
	let prev = !!opts(param).on;
	let stop = () => {};
	return {
		update(next) {
			const o = opts(next);
			if (!prev && o.on) { stop(); stop = glowOnce(node, o); }
			prev = !!o.on;
		},
		destroy: () => stop()
	};
}

/**
 * Licht am Rand einer Karte, einmal (stroke-dashoffset einer SVG-Linie über dem Rand). mode 'run' = ein Lichtstück
 * läuft einmal herum (D3 b), 'two' = zwei Lichter gegenläufig (D10 b), 'fill' = der Rand füllt sich und blendet aus.
 * Reduziert bzw. ohne Web Animations: der Rand leuchtet nur kurz (glowOnce). Baustein für E3 (noch ohne Einsatz).
 */
export function traceBorder(el, { mode = 'run', ms = 1000, delay = 0, color = 'var(--primary)' } = {}) {
	if (!el) return () => {};
	if (reducedMotion() || typeof el.animate !== 'function') return glowOnce(el, { ms: 400 });
	const w = el.clientWidth;
	const h = el.clientHeight;
	if (!w || !h) return () => {};
	const cs = getComputedStyle(el);
	const r = Math.min(Math.max(0, (parseFloat(cs.borderTopLeftRadius) || 0) - (parseFloat(cs.borderTopWidth) || 0)), w / 2, h / 2);
	const sw = 3;
	const len = 2 * (w + h - 4 * r) + 2 * Math.PI * r;
	const ns = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(ns, 'svg');
	svg.setAttribute('aria-hidden', 'true');
	svg.setAttribute('class', "tl-trace");
	svg.setAttribute('width', w);
	svg.setAttribute('height', h);
	const lights = mode === 'two' ? [0, -len / 2] : [0];
	const runs = lights.map((start) => {
		const rect = document.createElementNS(ns, 'rect');
		for (const [k, v] of Object.entries({ x: sw / 2, y: sw / 2, width: w - sw, height: h - sw, rx: Math.max(0, r - sw / 2), fill: 'none', 'stroke-width': sw, 'stroke-linecap': 'round' })) rect.setAttribute(k, v);
		rect.style.stroke = color;
		svg.append(rect);
		const piece = mode === 'fill' ? len : len * 0.18;
		rect.style.strokeDasharray = `${piece} ${len}`;
		const frames = mode === 'fill'
			? [{ strokeDashoffset: len, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: 0.7 }, { strokeDashoffset: 0, opacity: 0 }]
			: [{ strokeDashoffset: start, opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { strokeDashoffset: start - len, opacity: 0 }];
		return play(rect, frames, { duration: ms, delay, easing: mode === 'fill' ? EASE_OUT : EASE_IN_OUT, fill: 'both' });
	});
	el.append(svg);
	const done = () => svg.remove();
	const all = runs.filter(Boolean);
	if (all.length) Promise.all(all.map((a) => a.finished.catch(() => {}))).then(done);
	else done();
	return () => { for (const a of all) a.cancel(); done(); };
}

/** Kurve fürs Hochzählen (C1, C2, C4): schnell los, weich aus. t in [0, 1]. */
export const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** Zwischenwert beim Hochzählen, auf die Nachkommastellen des Endwerts gerundet (rein). */
export function countValue(from, to, t, digits = 0) {
	const f = 10 ** digits;
	return Math.round((from + (to - from) * easeOut(t)) * f) / f;
}

/**
 * Action (Zähl-Helfer, C1 c ab E8, C2 c ab E3): Zahl zählt einmal von `from` auf ihren Wert (rAF). Der Zähltext steht
 * in einem `aria-hidden`-Span, daneben der Endwert (`label`) als visuell verborgener Text: Screenreader lesen sofort
 * den Endwert (aria-label an span/b/strong wäre nach ARIA 1.2 unzulässig und wird ignoriert). Am Ende bzw. beim
 * Entfernen steht wieder nur der Endwert als Text. Reduziert: Endwert sofort.
 */
export function countUp(node, { to, from = 0, ms = 700, delay = 0, digits = 0, format = (v) => String(v), label = format(to) } = {}) {
	if (reducedMotion() || !Number.isFinite(to) || to === from || typeof requestAnimationFrame !== 'function') return {};
	const doc = node.ownerDocument;
	const shown = doc.createElement('span');
	shown.setAttribute('aria-hidden', 'true');
	shown.textContent = format(from);
	const said = doc.createElement('span');
	said.className = 'sr-only';
	said.textContent = label;
	node.replaceChildren(shown, said);
	let raf = 0;
	let start = 0;
	const finish = () => { node.textContent = format(to); };
	const step = (now) => {
		start ||= now + delay;
		const t = (now - start) / ms;
		if (t >= 1) { finish(); return; }
		shown.textContent = format(t <= 0 ? from : countValue(from, to, t, digits));
		raf = requestAnimationFrame(step);
	};
	raf = requestAnimationFrame(step);
	return { destroy: () => { cancelAnimationFrame(raf); finish(); } };
}

/** E7 b: Versatz der n-ten Zeile beim ersten Erscheinen (60 ms, höchstens die ersten 6, zusammen ≤ 300 ms; rein). */
export const STAGGER_STEP = 60;
export const STAGGER_ROWS = 6;
export const staggerDelay = (i) => (i < STAGGER_ROWS ? Math.min(i * STAGGER_STEP, 300) : null);

/**
 * Prinzip 12 (Sicherheit vor Feier, G; Erfolge J3): keine Feier und kein Glanz, wenn in dieser Einheit ein Schulterwert
 * ab 4 notiert ist, der Tipp „Schulterwert steigt“ gilt, das Trainingsprofil auf diesem Gerät gesperrt ist (`locked`:
 * ob eine Übung gemieden wird, ist dann unbekannt) oder es um eine Übung mit einer Belastung unter „Meiden“ geht
 * (`avoid`). Die Information (Text, Zahl, Pokal) bleibt.
 */
export const CELEBRATE_SHOULDER_MAX = 4; // (G)
export const celebrationAllowed = ({ shoulder = 0, shoulderRise = false, locked = false, avoid = false } = {}) =>
	!shoulderRise && !locked && !avoid && !(Number(shoulder) >= CELEBRATE_SHOULDER_MAX);

/**
 * „Dein Jahr“ (Erfolge EF-4, H2): die Zahl einer Karte wächst einmal von 0,9 auf 1 (300 ms, nur transform und opacity).
 * Reduziert bzw. ohne Web Animations: Endzustand sofort. Gibt die Dauer für die Warteschlange zurück (Moment `jahr`).
 */
export const POP_MS = 300;
export function popNumber(el) {
	if (!el || reducedMotion()) return 0;
	return play(el, [{ opacity: 0.4, transform: 'scale(0.9)' }, { opacity: 1, transform: 'scale(1)' }], { duration: POP_MS, easing: EASE_OUT }) ? POP_MS : 0;
}

/** Eine Bewegung, die so viel später als ihr Anlass an die Reihe käme, entfällt (G): sie wäre ein Sprung zurück. */
export const POP_LATE_MS = 50;
const clockMs = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());

/**
 * Zahl der gerade gezeigten Karte über den Moment `jahr` (Review EF-4): Eine noch laufende Bewegung desselben Elements
 * (vorige Karte) endet sofort im Endzustand; die neue spielt nur, wenn sie noch die gezeigte Karte ist (`current`) und
 * höchstens `POP_LATE_MS` nach dem Anlass an die Reihe kommt. Tippt man weiter, während die Zahl noch wächst, steht
 * die neue Zahl also gleich ruhig da, statt verspätet noch einmal zu wachsen.
 */
export function queuePop(queue, el, { current = () => true, clock = clockMs } = {}) {
	if (!queue || !el) return;
	if (typeof el.getAnimations === 'function') for (const a of el.getAnimations()) a.cancel();
	const at = clock();
	queue.add({ kind: 'jahr', play: () => (current() && clock() - at <= POP_LATE_MS ? popNumber(el) : 0), end: () => {} });
}

/**
 * Momente (G): höchstens ein Leuchten je Bildschirm und Moment; treffen mehrere zusammen, laufen sie nacheinander in
 * fester Reihenfolge. Was nicht an die Reihe kommt (Seite verlassen), zeigt nur den Endzustand.
 */
export const MOMENT_ORDER = ['bestwert', 'wochenziel', 'meilenstein', 'jahr', 'zone2', 'erledigt', 'upload', 'gewicht', 'heute', 'bereich', 'schritt', 'timer', 'pause'];
export const MOMENT_GAP = 150; // Pause zwischen zwei Momenten (G)
/**
 * Feiern (Erfolge K1): der Schalter „Erfolge zeigen“ aus beendet nur diese sofort im Endzustand. Erledigt (D4 b),
 * Upload fertig (D15 c), Gewicht eingetragen (F3 b) und der Trainingstag (D3 b) sind Rückmeldungen, keine Feier (G).
 */
export const FEIER_KINDS = ['bestwert', 'wochenziel', 'meilenstein', 'jahr', 'zone2'];
export const isFeier = (kind) => FEIER_KINDS.includes(kind);

/**
 * Warteschlange der Momente (rein bis auf den Zeitgeber). add({ kind, play, end }): `play()` startet das Leuchten und
 * gibt seine Dauer in ms zurück, `end()` setzt den Endzustand ohne Bewegung. Momente, die im selben Takt kommen,
 * werden nach MOMENT_ORDER sortiert; je Art läuft höchstens einer. `enabled(kind)` = false beendet den Moment sofort
 * ohne Leuchten; die gemeinsame Schlange bekommt im Layout `setEnabled` (Schalter „Erfolge zeigen“ aus → keine Feier,
 * `FEIER_KINDS`). Gespeichert wird nichts; welche Momente der Startseite schon liefen, merkt `achieve.js` (`tl-moments`).
 */
export function createMoments({ schedule = (f, ms) => setTimeout(f, ms), cancel = (t) => clearTimeout(t), enabled = () => true } = {}) {
	let pending = [];
	let timer = null;
	let running = false;
	const rank = (k) => { const i = MOMENT_ORDER.indexOf(k); return i < 0 ? MOMENT_ORDER.length : i; };
	function next() {
		timer = null;
		if (!pending.length) { running = false; return; }
		pending.sort((a, b) => rank(a.kind) - rank(b.kind));
		const m = pending.shift();
		running = true;
		let ms = 0;
		try { ms = Number(m.play?.()) || 0; } catch { m.end?.(); }
		timer = schedule(next, ms + (pending.length ? MOMENT_GAP : 0));
	}
	return {
		add(m) {
			if (!m) return;
			if (!enabled(m.kind)) { m.end?.(); return; }
			const same = pending.findIndex((p) => p.kind === m.kind);
			if (same >= 0) { pending[same].end?.(); pending.splice(same, 1); }
			pending.push(m);
			if (!running && timer == null) timer = schedule(next, 0);
		},
		clear() {
			if (timer != null) cancel(timer);
			timer = null;
			running = false;
			for (const m of pending) m.end?.();
			pending = [];
		},
		setEnabled(fn) { enabled = typeof fn === 'function' ? fn : () => true; },
		get size() { return pending.length; }
	};
}

/** Gemeinsame Warteschlange der Seite (je Bildschirm eine; das Layout leert sie beim Seitenwechsel). */
export const moments = createMoments();

/**
 * F6 c: Lage des Offline-Hinweises (rein). Unten über der Tab-Leiste nur auf Tab-Seiten ohne feste Aktionsleiste
 * (der Rückgängig-Hinweis steht dann darüber), sonst oben wie F6 b. Einsatz mit E3 (Sync-Zeile der Startseite).
 */
export const offlinePlacement = ({ tabs = false, actionBar = false } = {}) => (tabs && !actionBar ? 'bottom' : 'top');

/**
 * F1 c: Radius des Kreises, der vom Tipp-Punkt (x, y) aus die ganze Fläche w × h bedeckt (rein).
 */
export const circleRadius = (x, y, w, h) => Math.ceil(Math.hypot(Math.max(x, w - x), Math.max(y, h - y)));

/**
 * E3 c: Ein Schalter, der von Hand eingeschaltet wird, leuchtet einmal (700 ms, Ebene ::before in app.css). Ein
 * Listener für das ganze Dokument, damit jeder `input.switch` es kann, ohne jede Seite anzufassen.
 */
export function installSwitchGlow(doc = typeof document !== 'undefined' ? document : null) {
	if (!doc) return () => {};
	const on = (e) => {
		const el = e.target;
		if (!e.isTrusted || !el?.matches?.('input.switch') || !el.checked) return;
		el.classList.remove("tl-switch-glow");
		void el.offsetWidth;
		el.classList.add("tl-switch-glow");
		setTimeout(() => el.classList.remove("tl-switch-glow"), 750);
	};
	doc.addEventListener('change', on, true);
	return () => doc.removeEventListener('change', on, true);
}

/**
 * Fläche für Effekte im Knopf (M2): eine Ebene unter dem Inhalt, auf die Form des Knopfs beschnitten (isolation +
 * z-index -1 malt über dem Hintergrund und unter dem Text). Ein eigener Clip statt overflow am Knopf, damit dessen
 * Leuchten (tl-glow::after) sichtbar bleibt. Gibt { layer, done } zurück; done() räumt auf.
 */
function fxLayer(el) {
	const doc = el.ownerDocument;
	const clip = doc.createElement('span');
	clip.className = "tl-fxclip";
	clip.setAttribute('aria-hidden', 'true');
	el.classList.add("tl-fxhost");
	el.prepend(clip);
	const done = () => { clip.remove(); if (!el.querySelector(':scope > .tl-fxclip')) el.classList.remove("tl-fxhost"); };
	return { layer: clip, done };
}

/** Tipp-Punkt relativ zum Element; Tastatur (detail 0) bzw. ohne Koordinaten: Mitte. */
export function tapPoint(e, rect) {
	const inside = e && Number.isFinite(e.clientX) && (e.detail ?? 1) > 0 && (e.clientX || e.clientY);
	return inside
		? { x: Math.min(rect.width, Math.max(0, e.clientX - rect.left)), y: Math.min(rect.height, Math.max(0, e.clientY - rect.top)) }
		: { x: rect.width / 2, y: rect.height / 2 };
}

function circleAt(layer, x, y, r, cls) {
	const c = layer.ownerDocument.createElement('span');
	c.className = cls;
	Object.assign(c.style, { left: `${x - r}px`, top: `${y - r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
	layer.append(c);
	return c;
}

/**
 * B1 c: der erfasste Satz füllt sich als Kreis vom Tipp-Punkt (300 ms, nur transform); bis dahin zeigt der Knopf
 * die alte Fläche (data-fx). Reduziert bzw. ohne Web Animations: Endzustand sofort. Gibt die Dauer zurück.
 */
export const FILL_MS = 300;
export function fillFrom(el, e) {
	if (!el || reducedMotion() || typeof el.animate !== 'function') return 0;
	const rect = el.getBoundingClientRect();
	if (!rect.width || !rect.height) return 0;
	const { x, y } = tapPoint(e, rect);
	const { layer, done } = fxLayer(el);
	const dot = circleAt(layer, x, y, circleRadius(x, y, rect.width, rect.height), "tl-fill");
	el.dataset.fx = 'fill';
	const a = play(dot, [{ transform: 'scale(0)' }, { transform: 'scale(1)' }], { duration: FILL_MS, easing: EASE_OUT });
	const end = () => { delete el.dataset.fx; done(); };
	if (a) a.finished.then(end, end); else end();
	return a ? FILL_MS : 0;
}

/**
 * B1 c, E1 b: Lucide-Häkchen zeichnet sich (stroke-dashoffset, `fill: backwards`, damit es vor dem Start leer ist).
 * Reduziert: sofort da. Gibt die Dauer samt Verzögerung zurück.
 */
export function drawIcon(svg, { ms = 250, delay = 0 } = {}) {
	if (!svg || reducedMotion()) return 0;
	let longest = 0;
	for (const p of svg.querySelectorAll('path, polyline, line')) {
		const len = typeof p.getTotalLength === 'function' ? Math.ceil(p.getTotalLength()) || 24 : 24;
		const a = play(p, [{ strokeDasharray: `${len}`, strokeDashoffset: len }, { strokeDasharray: `${len}`, strokeDashoffset: 0 }], { duration: ms, delay, easing: EASE_OUT, fill: 'backwards' });
		if (a) longest = ms + delay;
	}
	return longest;
}

/**
 * D1 c: Welle vom Tipp-Punkt (550 ms, transform und opacity) und Leuchten nach außen; für „Starten“ und „Einheit
 * speichern“ auf pointerdown (sichtbar, bevor die Seite wechselt). Reduziert: nur ein kurzer Schein.
 */
export const WAVE_MS = 550;
export function pressWave(el, e) {
	if (!el) return () => {};
	if (reducedMotion() || typeof el.animate !== 'function') return glowOnce(el, { ms: 400 });
	const rect = el.getBoundingClientRect();
	const { x, y } = tapPoint(e, rect);
	const { layer, done } = fxLayer(el);
	const wave = circleAt(layer, x, y, circleRadius(x, y, rect.width, rect.height), "tl-wave");
	const a = play(wave, [{ transform: 'scale(0.05)', opacity: 0.95 }, { transform: 'scale(1)', opacity: 0 }], { duration: WAVE_MS, easing: EASE_OUT });
	if (a) a.finished.then(done, done); else done();
	const stop = glowOnce(el, { ms: WAVE_MS });
	return () => { a?.cancel(); done(); stop(); };
}

/**
 * B2 d mit Funken (Lukas 18. 12. 2026): Bestwert-Satz. Pokal wächst 0,6 → 1 (300 ms), aus dem Knopf springen Funken
 * (`sparks`), der Knopf leuchtet in --record (700 ms). Für den Moment `bestwert`; reduziert nur ein kurzer Schein.
 * Gibt die Dauer zurück.
 */
export const RECORD_MS = 700;
export function recordShine(el, icon) {
	if (!el) return 0;
	if (reducedMotion() || typeof el.animate !== 'function') { glowOnce(el, { tone: 'record', ms: 400 }); return 400; }
	play(icon, [{ transform: 'scale(0.6)', opacity: 0.5 }, { transform: 'scale(1)', opacity: 1 }], { duration: POP_MS, easing: EASE_OUT });
	sparks(el, { glow: false });
	glowOnce(el, { tone: 'record', ms: RECORD_MS });
	return RECORD_MS;
}

/**
 * Funken (Bereich fertig, Ziel am Timer, Bestwert; Lukas 18. 12. 2026, Vorschlag 3): 14 Funken springen einmal aus der
 * Mitte des Elements nach außen und verblassen, dazu eine Welle in --success (620 ms). Nur Weg und Ausblenden, kein
 * Blinken (Prinzip 11). Reduziert: nur ein kurzer grüner Schein. Gibt die Dauer zurück.
 */
export const SPARK_MS = 620;
const SPARK_TONES = ['var(--success)', 'var(--record)', 'var(--primary)', 'var(--foreground)'];
export function sparks(el, { n = 14, glow = true } = {}) {
	if (!el) return 0;
	if (reducedMotion() || typeof el.animate !== 'function') { if (glow) glowOnce(el, { tone: 'ok', ms: 400 }); return glow ? 400 : 0; }
	const doc = el.ownerDocument;
	const layer = doc.createElement('span');
	layer.className = "tl-sparks";
	layer.setAttribute('aria-hidden', 'true');
	el.classList.add("tl-fxhost");
	el.append(layer);
	const r = Math.max(14, Math.min(120, (el.offsetWidth || 52) / 2));
	const wave = doc.createElement('span');
	wave.className = "tl-spark-wave";
	Object.assign(wave.style, { left: `${-r}px`, top: `${-r}px`, width: `${2 * r}px`, height: `${2 * r}px` });
	layer.append(wave);
	play(wave, [{ opacity: 0.8, transform: 'scale(0.7)' }, { opacity: 0, transform: 'scale(1.6)' }], { duration: 520, easing: EASE_OUT, fill: 'backwards' });
	for (let i = 0; i < n; i++) {
		const k = doc.createElement('i');
		k.className = "tl-spark";
		k.style.background = SPARK_TONES[i % SPARK_TONES.length];
		layer.append(k);
		const a = (i * 360) / n + (i % 2 ? 8 : 0);
		play(k, [
			{ opacity: 1, transform: `rotate(${a}deg) translateY(${-(r * 0.85)}px) scaleY(1.5)` },
			{ opacity: 0, transform: `rotate(${a}deg) translateY(${-(r * 0.85 + 32)}px) scaleY(0.3)` }
		], { duration: SPARK_MS, easing: EASE_OUT, fill: 'backwards' });
	}
	setTimeout(() => { layer.remove(); if (!el.querySelector?.(':scope > .tl-fxclip, :scope > .tl-sparks')) el.classList.remove("tl-fxhost"); }, SPARK_MS + 80);
	return SPARK_MS;
}

/**
 * Konfetti bei „Einheit fertig“ (Lukas 18. 12. 2026, Vorschlag 2; Revision von C1 d/Paket 3, die Konfetti ausschlossen):
 * einmal 44 Stücke in Valo-Farben fallen über den Bildschirm (1,3–1,9 s), danach weg. Nur Weg und Ausblenden, kein
 * Blinken. Reduziert bzw. ohne Web Animations: nichts. Gibt die Dauer zurück.
 */
export const CONFETTI_MS = 2200;
const CONFETTI_TONES = ['var(--primary)', 'var(--record)', 'var(--foreground)', 'var(--success)', 'var(--primary-ink)'];
export function confetti(doc = globalThis.document, { n = 44, seed = 7 } = {}) {
	if (!doc?.body || reducedMotion()) return 0;
	const layer = doc.createElement('div');
	layer.className = "tl-confetti";
	layer.setAttribute('aria-hidden', 'true');
	if (typeof layer.animate !== 'function') return 0;
	doc.body.append(layer);
	let x = seed;
	const rnd = () => (x = (x * 9301 + 49297) % 233280) / 233280;
	const h = (doc.defaultView?.innerHeight || 844) + 40;
	for (let i = 0; i < n; i++) {
		const k = doc.createElement('i');
		k.className = i % 3 ? "tl-confetto" : "tl-confetto tl-confetto--round";
		k.style.left = `${(4 + rnd() * 92).toFixed(1)}%`;
		k.style.background = CONFETTI_TONES[i % CONFETTI_TONES.length];
		layer.append(k);
		const dx = Math.round((rnd() - 0.5) * 140), rot = Math.round((rnd() - 0.5) * 900);
		play(k, [
			{ opacity: 1, transform: 'translate(0, 0) rotate(0deg)' },
			{ opacity: 1, transform: `translate(${dx * 0.8}px, ${h * 0.8}px) rotate(${rot * 0.8}deg)`, offset: 0.8 },
			{ opacity: 0, transform: `translate(${dx}px, ${h}px) rotate(${rot}deg)` }
		], { duration: 1300 + Math.round(rnd() * 600), delay: Math.round(rnd() * 260), easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)', fill: 'backwards' });
	}
	setTimeout(() => layer.remove(), CONFETTI_MS + 100);
	return CONFETTI_MS;
}

/**
 * C1 c: Zeilen erscheinen nacheinander (50 ms versetzt, 250 ms, 10 px, `fill: backwards`). Reduziert: sofort.
 * Gibt die Gesamtdauer zurück.
 */
export const ENTER_STEP = 50;
export function staggerIn(nodes, { start = 0, step = ENTER_STEP, ms = 250 } = {}) {
	if (reducedMotion()) return 0;
	let end = 0;
	[...nodes].forEach((n, i) => {
		const delay = start + i * step;
		if (play(n, [{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: ms, delay, easing: EASE_OUT, fill: 'backwards' })) end = delay + ms;
	});
	return end;
}

/**
 * D6 c: die gewählte Fläche einer Segment-Steuerung gleitet vom alten zum neuen Feld (320 ms, transform). Eine
 * Kopie der Fläche (tl-seg-glide) liegt über der Leiste; das neue Feld zeigt seine Tönung erst am Ende (data-glide).
 * Reduziert bzw. ohne Web Animations: springt. Gibt die Dauer zurück.
 */
export const GLIDE_MS = 320;
export function glideBetween(host, from, to) {
	if (!host || !from || !to || from === to || reducedMotion() || typeof host.animate !== 'function') return 0;
	const h = host.getBoundingClientRect();
	const a = from.getBoundingClientRect();
	const b = to.getBoundingClientRect();
	if (!b.width || !a.width) return 0;
	const ghost = host.ownerDocument.createElement('span');
	ghost.className = "tl-seg-glide";
	ghost.setAttribute('aria-hidden', 'true');
	Object.assign(ghost.style, { left: `${b.left - h.left - host.clientLeft}px`, top: `${b.top - h.top - host.clientTop}px`, width: `${b.width}px`, height: `${b.height}px` });
	host.append(ghost);
	to.dataset.glide = '';
	const dx = a.left - b.left;
	const dy = a.top - b.top;
	const anim = play(ghost, [
		{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width}, ${a.height / b.height})`, transformOrigin: '0 0' },
		{ transform: 'none', transformOrigin: '0 0' }
	], { duration: GLIDE_MS, easing: EASE_IN_OUT });
	const end = () => { ghost.remove(); delete to.dataset.glide; };
	if (anim) anim.finished.then(end, end); else end();
	return anim ? GLIDE_MS : 0;
}

/**
 * D5 c: ein Schritt ist fertig – sein Segment leuchtet grün (450 ms), danach das nächste offene in --primary (450 ms).
 * Rückmeldung, keine Feier (Moment `schritt`). Reduziert: Endzustand (nur die Farbe wechselt). Gibt die Dauer zurück.
 */
export const SEG_GLOW_MS = 450;
export function segmentGlow(done, next, { schedule = (f, ms) => setTimeout(f, ms) } = {}) {
	if (!done || reducedMotion()) return 0;
	const stop = glowOnce(done, { tone: 'ok', ms: SEG_GLOW_MS });
	if (!next) return SEG_GLOW_MS;
	// erst das fertige Segment ganz aus, dann das nächste: nie zwei Leuchten zugleich
	schedule(() => { stop(); glowOnce(next, { ms: SEG_GLOW_MS }); }, SEG_GLOW_MS);
	return 2 * SEG_GLOW_MS;
}

/** B3 d: so lange vor dem Pausenende wechselt das Panel auf „Weiter mit …“ und leuchtet (G). */
export const REST_END_MS = 600;
/** D12 b: Timer-Ring leuchtet am Ende grün (G). */
export const TIMER_GLOW_MS = 1000;
