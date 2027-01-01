// Gesten: Während der Finger liegt, folgt das Element ihm 1:1. Beim Loslassen entscheiden
// Weg oder Tempo, und die Bewegung läuft mit einer Kurve aus, die zum Tempo passt.

import { EASE_OUT, EASE_SHEET } from './motion.js';

// Kurven und „Bewegung reduzieren“ an einer Stelle (motion.js); hier weitergereicht für die bisherigen Aufrufer.
export { EASE_OUT, EASE_SHEET, reducedMotion } from './motion.js';

/** Widerstand über eine Grenze hinaus: das Element bewegt sich nur noch ein Fünftel. */
export const rubber = (d) => d * 0.2;

/** Tempo in px/ms aus den Messpunkten der letzten 100 ms ({ t, [axis] }). */
export function velocity(samples, axis) {
	if (samples.length < 2) return 0;
	const last = samples[samples.length - 1];
	const first = samples.find((s) => last.t - s.t <= 100) ?? samples[0];
	const dt = last.t - first.t;
	return dt > 0 ? (last[axis] - first[axis]) / dt : 0;
}

/** Weit genug (Anteil der Strecke) oder schnell genug in Zugrichtung (v in px/ms, positiv = Zugrichtung). */
export const commits = (dist, size, v, { ratio, minV = 0.5 }) => dist > size * ratio || (v > minV && dist > 12);

/** Dauer fürs Auslaufen: restliche Strecke mit dem Tempo beim Loslassen, begrenzt. */
export const settleMs = (rest, v, min = 120, max = 300) => Math.round(Math.min(max, Math.max(min, rest / Math.max(v, 1))));

/** Messpunkt anhängen, nur die letzten 150 ms behalten. */
export function sample(list, point) {
	list.push(point);
	while (list.length > 2 && point.t - list[0].t > 150) list.shift();
}

/**
 * Bottom-Sheet nach unten ziehen zum Schließen. Startet nur, wenn der Inhalt oben steht,
 * damit Scrollen im Sheet unverändert funktioniert. canDismiss() = false (ungespeicherte Eingaben, Muster M-05): das
 * Sheet federt zurück, die Rückfrage stellt der Aufrufer im selben Sheet. Rückgabe: Aufräumfunktion.
 */
export function sheetDrag(node, onDismiss, canDismiss = () => true) {
	let g = null;
	const overlay = () => {
		const prev = node.previousElementSibling;
		return prev?.matches?.('[data-slot="sheet-overlay"]') ? prev : null;
	};
	const style = (el, transform, opacity, transition) => {
		if (!el) return;
		el.style.transition = transition;
		if (transform !== null) el.style.transform = transform;
		if (opacity !== null) el.style.opacity = opacity;
	};

	function start(e) {
		// zweiter Finger während des Zugs: Das Sheet folgt weiter dem ersten, sonst bliebe es verschoben stehen (BAUST-02)
		if (g?.drag && e.touches.length > 1) return;
		const t = e.touches[0];
		if (e.touches.length !== 1 || e.target.closest?.('input, textarea, select')) { g = null; return; }
		g = { x: t.clientX, y: t.clientY, top: node.scrollTop <= 0, drag: false, off: 0, samples: [] };
	}
	function move(e) {
		if (!g) return;
		const t = e.touches[0];
		const dx = t.clientX - g.x, dy = t.clientY - g.y;
		if (!g.drag) {
			if (!g.top || dy < 0 || Math.abs(dx) > Math.abs(dy)) {
				if (Math.abs(dx) + Math.abs(dy) > 8) g = null;
				return;
			}
			// Oben angekommen und nach unten: kein Gummiband-Scrollen, das Sheet selbst bewegt sich.
			if (e.cancelable) e.preventDefault();
			if (dy < 8) return;
			g.drag = true;
			g.y = t.clientY;
			style(node, null, null, 'none');
			style(overlay(), null, null, 'none');
		}
		if (e.cancelable) e.preventDefault();
		const d = t.clientY - g.y;
		g.off = d >= 0 ? d : Math.max(-40, rubber(d));
		sample(g.samples, { y: t.clientY, t: e.timeStamp });
		node.style.transform = `translateY(${g.off}px)`;
		const ov = overlay();
		if (ov) ov.style.opacity = String(1 - Math.min(1, Math.max(0, g.off) / node.offsetHeight));
	}
	function end(e) {
		if (!g?.drag) { g = null; return; }
		if (e.touches?.length) { g.y = e.touches[0].clientY - g.off; g.samples = []; return; } // ein Finger liegt noch und führt weiter, ohne Sprung
		const { off, samples } = g;
		g = null;
		const h = node.offsetHeight;
		const v = velocity(samples, 'y');
		if (e.type === 'touchend' && commits(off, h, v, { ratio: 0.3 }) && canDismiss()) {
			// Ab 640 px schwebt das Sheet über dem Rand: um diesen Abstand weiter, damit es ganz verschwindet.
			const gap = Math.max(0, innerHeight - (node.getBoundingClientRect().bottom - off));
			const ms = settleMs(h + gap - off, v, 140, 320);
			// Deckkraft fest auf 1: Das Ausblende-CSS ab 640 px (data-ending-style: opacity 0) würde das Sheet
			// sonst schlagartig verschwinden lassen, weil die Inline-Transition nur `transform` animiert.
			style(node, `translateY(${h + gap}px)`, '1', `transform ${ms}ms ${EASE_OUT}`);
			style(overlay(), null, '0', `opacity ${ms}ms ${EASE_OUT}`);
			onDismiss();
			return;
		}
		style(node, '', null, `transform 300ms ${EASE_SHEET}`);
		style(overlay(), null, '', `opacity 300ms ${EASE_SHEET}`);
		setTimeout(() => {
			if (g?.drag) return;
			node.style.transition = '';
			const ov = overlay();
			if (ov) ov.style.transition = '';
		}, 320);
	}

	node.addEventListener('touchstart', start, { passive: true });
	node.addEventListener('touchmove', move, { passive: false });
	node.addEventListener('touchend', end);
	node.addEventListener('touchcancel', end);
	return () => {
		node.removeEventListener('touchstart', start);
		node.removeEventListener('touchmove', move);
		node.removeEventListener('touchend', end);
		node.removeEventListener('touchcancel', end);
	};
}

/** Letzter gesetzter Wert, damit ein Sheet beim Ausblenden seinen Inhalt behält. */
export function holder() {
	let last = null;
	return (v) => (v ? (last = v) : last);
}
