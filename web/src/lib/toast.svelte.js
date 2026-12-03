// Zustand für UndoToast: show(text, undo) zeigt 5 s, undo() führt die Rücknahme einmal aus.
export function toaster(ms = 5000) {
	let current = $state(null);
	let timer;
	return {
		get current() {
			return current;
		},
		show(text, undo = null) {
			clearTimeout(timer);
			current = { text, undo };
			timer = setTimeout(() => (current = null), ms);
		},
		undo() {
			const u = current?.undo;
			clearTimeout(timer);
			current = null;
			return u?.();
		},
		clear() {
			clearTimeout(timer);
			current = null;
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
