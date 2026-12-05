// Bewegung (Konzept docs/konzepte/animationen.md): kleine Helfer und reine Regeln. Bewegung erklärt einen Zustandswechsel
// oder feiert einen seltenen Moment einmal kurz, nie in Schleife (Prinzipien 1–12). „Bewegung reduzieren“ macht sie
// sanfter, nicht null: Überblendung statt Weg, kein Skalieren, kein Überschwingen; die Information bleibt vollständig.

import { flip } from 'svelte/animate';
import { fade } from 'svelte/transition';
import { normPath, TAB_PATHS } from './nav.js';

export const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Einmalige Web-Animation (läuft ab iOS 13.4); ohne Unterstützung bleibt es beim sofortigen Wechsel (Prinzip 10). */
export function play(el, frames, opts) {
	if (!el || typeof el.animate !== 'function') return null;
	try { return el.animate(frames, opts); } catch { return null; }
}

/**
 * A2 b: Listen. Entfernte Zeilen blenden aus (150 ms), die übrigen rücken nach (FLIP 200 ms). Reduziert: nur
 * Deckkraft, kein Nachrücken. Nicht in SortList: Eine ausblendende Zeile bliebe 150 ms im DOM und verfälschte die
 * Zielpositionen beim Umsortieren (SortList misst seine Zeilen); dort wechselt die Liste sofort.
 */
export const listOut = (node) => fade(node, { duration: 150 });
export const listFlip = (node, rects) => flip(node, rects, { duration: reducedMotion() ? 0 : 200, easing: (t) => 1 - Math.pow(1 - t, 3) });

export const canViewTransition = () => typeof document !== 'undefined' && typeof document.startViewTransition === 'function';

/**
 * A1 b: Übergang bei einer Client-Navigation (rein). 'page' = Überblendung, neue Seite 16 px von unten (CSS in app.css),
 * null = sofort. Tab-Wechsel bleiben sofort (wie in iOS), ebenso Wechsel innerhalb einer Seite (nur Query, z. B. ?v=),
 * Seitenaufrufe, die die Seite neu laden, und Zurück per Wischgeste im Safari-Tab (dort animiert Safari selbst; in der
 * installierten Web-App und der iPhone-App gibt es die Geste nicht, Hin und Zurück sehen dort gleich aus).
 */
export function pageTransition({ from, to, type, willUnload = false, standalone = false, supported = true }) {
	if (!supported || willUnload || !from || !to) return null;
	const a = normPath(from);
	const b = normPath(to);
	if (a === b) return null;
	if (TAB_PATHS.includes(a) && TAB_PATHS.includes(b)) return null;
	if (type === 'popstate' && !standalone) return null;
	return 'page';
}

/** Läuft die Seite als installierte Web-App bzw. in der iPhone-App (keine Zurück-Wischgeste des Browsers)? */
export const standaloneApp = () =>
	typeof window !== 'undefined' && (!!window.Capacitor || window.navigator?.standalone === true || (typeof matchMedia === 'function' && matchMedia('(display-mode: standalone)').matches));

/**
 * D1 c: Lichtwelle beim Loslassen, nur an „Starten“ und „Einheit speichern“ (550 ms; CSS .tl-wave/.tl-wave-run in
 * app.css, reduziert nur ein Leuchten). Als Klick-Helfer, damit es auch an der shadcn-Button-Komponente geht.
 */
export function waveClick(e) {
	const el = e?.currentTarget;
	if (!el?.classList) return;
	el.classList.remove("tl-wave-run");
	void el.offsetWidth; // neu starten, falls noch eine Welle läuft
	el.classList.add("tl-wave-run");
	setTimeout(() => el.classList.remove("tl-wave-run"), 600);
}

/**
 * Licht am Rand einer Karte, einmal (nur stroke-dashoffset einer SVG-Linie über dem Rand, keine Farb-Animation):
 * mode 'run' = ein kurzes Lichtstück läuft einmal herum (D3 b, Heute-Karte, 1 s), 'fill' = der Rand füllt sich und
 * blendet aus (D10 c, Wochenziel). Reduziert bzw. ohne Web Animations: der Rand leuchtet nur (Klasse tl-glow).
 * Gibt eine Aufräumfunktion zurück.
 */
export function traceBorder(el, { mode = 'run', ms = 1000, delay = 0, color = 'var(--primary)' } = {}) {
	if (!el) return () => {};
	const glow = () => {
		el.classList.add("tl-glow");
		const t = setTimeout(() => el.classList.remove("tl-glow"), (delay || 0) + 1000);
		return () => { clearTimeout(t); el.classList.remove("tl-glow"); };
	};
	if (reducedMotion() || typeof el.animate !== 'function') return glow();
	const w = el.clientWidth; // Innenmaß: Das SVG liegt im Rand (position: absolute, inset 0)
	const h = el.clientHeight;
	if (!w || !h) return () => {};
	const cs = getComputedStyle(el);
	const r = Math.min(Math.max(0, (parseFloat(cs.borderTopLeftRadius) || 0) - (parseFloat(cs.borderTopWidth) || 0)), w / 2, h / 2);
	const sw = 3;
	const len = 2 * (w + h - 4 * r) + 2 * Math.PI * r; // Umfang des abgerundeten Rechtecks
	const ns = 'http://www.w3.org/2000/svg';
	const svg = document.createElementNS(ns, 'svg');
	svg.setAttribute('aria-hidden', 'true');
	svg.setAttribute('class', "tl-trace");
	svg.setAttribute('width', w);
	svg.setAttribute('height', h);
	const rect = document.createElementNS(ns, 'rect');
	for (const [k, v] of Object.entries({ x: sw / 2, y: sw / 2, width: w - sw, height: h - sw, rx: Math.max(0, r - sw / 2), fill: 'none', 'stroke-width': sw, 'stroke-linecap': 'round' })) rect.setAttribute(k, v);
	rect.style.stroke = color;
	svg.append(rect);
	el.append(svg);
	const piece = mode === 'run' ? len * 0.18 : len;
	rect.style.strokeDasharray = `${piece} ${len}`;
	const frames = mode === 'run'
		? [{ strokeDashoffset: 0, opacity: 0 }, { opacity: 1, offset: 0.1 }, { opacity: 1, offset: 0.85 }, { strokeDashoffset: -len, opacity: 0 }]
		: [{ strokeDashoffset: len, opacity: 1 }, { strokeDashoffset: 0, opacity: 1, offset: 0.7 }, { strokeDashoffset: 0, opacity: 0 }];
	const run = play(rect, frames, { duration: ms, delay, easing: mode === 'run' ? 'cubic-bezier(0.77, 0, 0.175, 1)' : 'cubic-bezier(0.23, 1, 0.32, 1)', fill: 'both' });
	const done = () => svg.remove();
	if (run) { run.onfinish = done; run.oncancel = done; } else done();
	return () => { run?.cancel(); done(); };
}

/**
 * D2 b: Ein Speichern-Knopf leuchtet einmal (700 ms), wenn er von gesperrt zu bereit wechselt (Action, Parameter =
 * gesperrt). Der erste Stand leuchtet nie. Reduziert: gleich (nur Deckkraft einer Schattenebene).
 */
export function readyGlow(node, disabled) {
	let prev = !!disabled;
	let t;
	return {
		update(next) {
			next = !!next;
			if (prev && !next) {
				node.classList.add("tl-glow");
				node.style.setProperty('--glow-ms', '700ms');
				clearTimeout(t);
				t = setTimeout(() => node.classList.remove("tl-glow"), 750);
			}
			prev = next;
		},
		destroy: () => clearTimeout(t)
	};
}

/** Kurve fürs Hochzählen (C1, C2, C4): schnell los, weich aus (wie --ease-out). t in [0, 1]. */
export const easeOut = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/** Zwischenwert beim Hochzählen, auf die Nachkommastellen des Endwerts gerundet (rein). */
export function countValue(from, to, t, digits = 0) {
	const f = 10 ** digits;
	return Math.round((from + (to - from) * easeOut(t)) * f) / f;
}

/**
 * Action: Zahl zählt einmal von `from` auf ihren Wert hoch (rAF, pausiert im Hintergrund). Der Text des Elements ist
 * dabei nur optisch; Screenreader lesen sofort den Endwert über aria-label (C1 c). Reduziert: Endwert sofort.
 */
export function countUp(node, { to, from = 0, ms = 700, delay = 0, digits = 0, format = (v) => String(v), label = format(to) } = {}) {
	if (reducedMotion() || !Number.isFinite(to) || to === from) return {};
	node.setAttribute('aria-label', label);
	node.textContent = format(from);
	let raf = 0;
	let start = 0;
	const step = (now) => {
		start ||= now + delay;
		const t = (now - start) / ms;
		node.textContent = format(t <= 0 ? from : countValue(from, to, t, digits));
		if (t < 1) raf = requestAnimationFrame(step);
		else node.removeAttribute('aria-label');
	};
	raf = requestAnimationFrame(step);
	return { destroy: () => cancelAnimationFrame(raf) };
}

/**
 * Prinzip 12 (Sicherheit vor Feier, Gamification J3, G): keine Feier und kein Glanz, wenn in dieser Einheit ein
 * Schulterwert ab 4 notiert ist oder der Tipp „Schulterwert steigt“ gilt. Die Information (Text, Zahl, Pokal) bleibt.
 */
export const CELEBRATE_SHOULDER_MAX = 4; // (G)
export const celebrationAllowed = ({ shoulder = 0, shoulderRise = false } = {}) => !shoulderRise && !(Number(shoulder) >= CELEBRATE_SHOULDER_MAX);

// Einmalige Momente der Startseite: Lichtlauf um die Heute-Karte (D3, einmal je Tag), „Erledigt“ (D4, einmal je
// Einheit), Wochenziel (C2 + C4 + D10, einmal je Woche) und Zone-2-Soll (D9). Kontodaten (Kontowechsel löscht sie),
// nur Datum bzw. IDs, keine Gesundheitsdaten.
export const MOMENTS_KEY = 'tl-moments';

export function readMoments() {
	try {
		const v = JSON.parse(localStorage.getItem(MOMENTS_KEY));
		return v && typeof v === 'object' ? v : {};
	} catch { return {}; }
}

export function writeMoments(v) {
	try { localStorage.setItem(MOMENTS_KEY, JSON.stringify(v)); } catch { /* voll oder gesperrt: dann eben noch einmal */ }
}

/**
 * Welche Momente sind beim Öffnen der Startseite fällig? (rein) `state` = gespeicherter Stand, Rückgabe { due, next }.
 * - today: Heute-Karte steht am Trainingstag (planned) und der Tag hatte noch keinen Lichtlauf
 * - done: IDs erledigter Einheiten von heute, die noch nicht als „Erledigt“ erschienen sind (D4)
 * - week: Kraft-Soll dieser Woche gerade erfüllt (C2/C4/D10), einmal je Woche
 * - zone2: Zone-2-Soll erfüllt, einmal je Woche (D9); fällt es mit dem Wochenziel zusammen, nur ein Leuchten (C2)
 * Erster Aufruf ohne Stand (gerade aktualisiert, neues Gerät): Bereits Erledigtes gilt als gesehen, damit nicht alles
 * auf einmal feiert; nur der Lichtlauf des Tages darf laufen.
 */
export function dueMoments(state, { day, week, planned = false, doneIds = [], kraftMet = false, zone2Met = false }) {
	const fresh = !state || !state.day;
	const s = state || {};
	const sameWeek = s.week === week;
	const seen = s.day === day ? (s.done || []) : [];
	const due = {
		today: planned && !(s.day === day && s.today),
		done: fresh ? [] : doneIds.filter((id) => !seen.includes(id)),
		week: !fresh && kraftMet && !(sameWeek && s.kraft),
		zone2: !fresh && zone2Met && !(sameWeek && s.zone2)
	};
	if (due.week) due.zone2 = false; // höchstens ein Leuchten je Bildschirm und Moment (G)
	const next = {
		day,
		today: (s.day === day && s.today) || planned,
		done: [...new Set([...seen, ...doneIds])].slice(-10),
		week,
		kraft: (sameWeek && s.kraft) || kraftMet,
		zone2: (sameWeek && s.zone2) || zone2Met
	};
	return { due, next };
}
