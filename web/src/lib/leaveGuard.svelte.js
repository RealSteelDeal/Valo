// Rückfrage beim Verlassen einer Seite mit ungespeicherten Eingaben (Redesign R7): `ConfirmSheet` statt
// `window.confirm`. Die Navigation wird abgebrochen und nach „Verwerfen“ wiederholt (Link/goto: dieselbe Adresse,
// Zurück-Geste/popstate: derselbe Schritt in der Geschichte). Beim Schließen des Tabs bzw. Neuladen (`leave`) fragt
// wie bisher der Browser selbst. Aufruf während der Initialisierung der Seite (wegen `beforeNavigate`).
// Keine gestapelten Sheets: Ist beim Verlassen ein anderes Sheet offen (z. B. das Satz-Sheet, dann die
// Zurück-Geste), schließt es erst; die Rückfrage folgt, sobald es ausgeblendet ist.
import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
import { shallowGoto } from './nav.js';

/** So lange darf das andere Sheet zum Ausblenden brauchen (BottomSheet: 500 ms), sonst bleibt es ohne Rückfrage. */
const CLOSE_WAIT_MS = 900;

const openSheet = () => document.querySelector('[data-slot="sheet-content"]');

/** Offenes Sheet schließen (Escape gehört bei bits-ui dem obersten Dialog) und warten, bis es weg ist. */
function closeOpenSheet() {
	const el = openSheet();
	if (!el) return Promise.resolve(true);
	el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
	const until = performance.now() + CLOSE_WAIT_MS;
	return new Promise((resolve) => {
		const check = () => {
			if (!openSheet()) resolve(true);
			else if (performance.now() > until) resolve(false);
			else requestAnimationFrame(check);
		};
		requestAnimationFrame(check);
	});
}

/**
 * dirty: () => boolean (ungespeicherte Eingaben; während des Speicherns bzw. nach dem Speichern false).
 * Liefert { open (reaktiv), confirm(), close() } für `<ConfirmSheet open={guard.open} onconfirm={guard.confirm} onclose={guard.close} />`.
 */
export function leaveGuard(dirty) {
	const st = $state({ open: false });
	let target = null;
	let pass = false;
	let asking = 0;
	// nach der freigegebenen Navigation wieder fragen (auch nach history.go, das kein Promise liefert, und wenn die
	// Seite bei gleicher Route mit anderer Adresse stehen bleibt)
	afterNavigate((nav) => { if (!shallowGoto(nav)) pass = false; });
	beforeNavigate((nav) => {
		if (pass || shallowGoto(nav) || !dirty()) return;
		nav.cancel();
		if (nav.type === 'leave' || !nav.to || st.open) return; // st.open: die Rückfrage steht schon
		target = nav.type === 'popstate' ? { delta: nav.delta || -1 } : { url: nav.to.url };
		const n = ++asking;
		closeOpenSheet().then((closed) => {
			if (n !== asking) return; // inzwischen neu gefragt
			// ließ sich das andere Sheet nicht schließen: Navigation bleibt abgebrochen, kein zweiter Dialog darüber
			if (!closed || !dirty()) { target = null; return; }
			st.open = true;
		});
	});
	return {
		get open() { return st.open; },
		close() { st.open = false; target = null; },
		confirm() {
			const t = target;
			st.open = false;
			target = null;
			if (!t) return;
			pass = true;
			if (t.delta) history.go(t.delta);
			else if (t.url.origin !== location.origin) location.href = t.url.href;
			else goto(t.url.href).catch(() => { location.href = t.url.href; }).finally(() => (pass = false)); // Ziel ohne Seite der App, z. B. eine Datei
		}
	};
}
