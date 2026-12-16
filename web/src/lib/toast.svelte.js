// Zustand für UndoToast (Muster M-01/M-07, Regeln in undoClock.js): show(text, undo, opts) zeigt einen Hinweis mit
// Frist nach Uhrzeit, undo() führt die Rücknahme einmal aus, solange die Frist läuft. opts: { ms, kind, action, tone }
// – ms Frist (Vorgabe UNDO_MS, nach dem Erfassen eines Satzes UNDO_SET_MS und dismiss() bei der nächsten Handlung),
// kind 'undo' | 'info' | 'check' | 'record' (Vorrang im einen Hinweisplatz), action { label, run } statt „Rückgängig“,
// tone 'record' (Bestwert-Fläche). Kehrt die App aus dem Hintergrund zurück, schließt ein abgelaufener Hinweis sofort.
import { UNDO_MS, stamp, expired, remaining, admit } from './undoClock.js';

export { UNDO_MS, UNDO_SET_MS } from './undoClock.js';

export function toaster(ms = UNDO_MS) {
	let current = $state(null);
	let waiting = null;
	let timer;
	let watching = false;

	const onVisible = () => {
		if (document.visibilityState === 'visible' && expired(current)) expire();
	};
	function watch(on) {
		if (typeof document === 'undefined' || on === watching) return;
		watching = on;
		if (on) document.addEventListener('visibilitychange', onVisible);
		else document.removeEventListener('visibilitychange', onVisible);
	}
	function arm() {
		clearTimeout(timer);
		if (!current) return watch(false);
		watch(true);
		// setTimeout läuft im Hintergrund gebremst oder gar nicht; maßgeblich ist die Uhrzeit (expire prüft sie).
		timer = setTimeout(expire, remaining(current));
	}
	function expire() {
		if (current && !expired(current)) return arm();
		current = null;
		const w = waiting;
		waiting = null;
		if (w) current = stamp(w);
		arm();
	}

	return {
		get current() {
			return current;
		},
		show(text, undo = null, opts = {}) {
			const next = { text, undo, kind: opts.kind || (undo ? 'undo' : 'info'), ms: opts.ms ?? ms, action: opts.action ?? null, tone: opts.tone };
			const how = admit(current, next, { waiting });
			if (how === 'drop') return false;
			if (how === 'queue') { waiting = next; return false; }
			current = stamp(next);
			arm();
			return true;
		},
		undo() {
			const u = expired(current) ? null : current?.undo;
			this.clear();
			return u?.();
		},
		/** Hinweis schließen (z. B. bei der nächsten Handlung in der Einheit); ein wartender rückt nach. */
		dismiss() {
			current = null;
			expire();
		},
		clear() {
			clearTimeout(timer);
			current = null;
			waiting = null;
			watch(false);
		}
	};
}

// Hinweis, der eine Seitennavigation überdauert (z. B. „gelöscht · Rückgängig“ aus dem Editor auf /plan).
let handoff = null;
export const passToast = (text, undo = null) => (handoff = { text, undo });
export function takeToast() {
	const h = handoff;
	handoff = null;
	return h;
}

/** Übergebenen Hinweis (passToast) in `toast` zeigen: mit Rückgängig als „undo“, sonst als Info (L-W05). */
export function showHandoff(toast) {
	const h = takeToast();
	if (h) toast.show(h.text, h.undo || null, h.undo ? {} : { kind: 'info' });
	return !!h;
}
