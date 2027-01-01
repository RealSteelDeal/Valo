// Rückfrage beim Verlassen einer Seite mit ungespeicherten Eingaben (Redesign R7): `ConfirmSheet` statt
// `window.confirm`. Die Navigation wird abgebrochen und nach „Verwerfen“ wiederholt (Link/goto: dieselbe Adresse,
// Zurück-Geste/popstate: derselbe Schritt in der Geschichte). Beim Schließen des Tabs bzw. Neuladen (`leave`) fragt
// wie bisher der Browser selbst. Aufruf während der Initialisierung der Seite (wegen `beforeNavigate`).
// Keine gestapelten Sheets: Ist beim Verlassen ein anderes Sheet offen, schließt es erst; die Rückfrage folgt, sobald es
// ausgeblendet ist. „Zurück“ (Taste, Geste) schließt auf jeder Seite nur das offene Sheet (`sheetBack`, 1. 1. 2027).
import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
import { shallowGoto } from './nav.js';

/** So lange darf das andere Sheet zum Ausblenden brauchen (BottomSheet: 500 ms), sonst bleibt es ohne Rückfrage. */
const CLOSE_WAIT_MS = 900;

export const openSheet = () => document.querySelector('[data-slot="sheet-content"]');

/** Offenes Sheet schließen (Escape gehört bei bits-ui dem obersten Dialog) und warten, bis es weg ist. */
export function closeOpenSheet() {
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
 * „Zurück“ (Android-Taste, Wischgeste) bei offenem Sheet: erst das Sheet schließen, wie der × (BAUST-12). Ein Sheet, das
 * gerade ausblendet, zählt nicht: Nach „Verwerfen“ geht die App selbst zurück, da steht die Rückfrage noch im Bild.
 */
const sheetFirst = (nav) => nav.type === 'popstate' && openSheet()?.dataset.state === 'open' && !withPage && !left.has(openSheet());
// Sheets der vorigen Seite blenden nach einem Seitenwechsel noch kurz aus und heißen so lange „open“: Ein schnelles
// „Zurück“ gälte sonst ihnen und bliebe ohne Wirkung.
const left = new WeakSet();
// Kam das Sheet schon mit der Seite (Link „Dein Verlauf“ öffnet die Übung), führt „Zurück“ dahin, woher man kam
let withPage = false;
export const sheetWithPage = (v) => (withPage = v);
/** Im Layout aus `onNavigate`: Die Seite wechselt, ihre offenen Sheets gehen mit. */
export function sheetsLeave(nav) {
	withPage = false;
	if (nav.from?.route?.id === nav.to?.route?.id) return;
	for (const el of document.querySelectorAll('[data-slot="sheet-content"]')) left.add(el);
}
/** Im Layout für alle Seiten, aus `beforeNavigate`: true = abgebrochen, das Sheet geht zu bzw. fragt nach Eingaben. */
export function sheetBack(nav) {
	if (!sheetFirst(nav)) return false;
	nav.cancel();
	// Erst wieder auf dem eigenen Eintrag stehen (SvelteKit geht nach dem Abbruch zurück): Räumt das Sheet beim Schließen die
	// Adresse auf (Verlauf), träfe es sonst den Eintrag der vorigen Seite
	let done = false;
	const close = () => { if (!done) { done = true; closeOpenSheet(); } };
	addEventListener('popstate', () => setTimeout(close), { once: true });
	setTimeout(close, 300);
	return true;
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
		if (pass || shallowGoto(nav) || !dirty() || sheetFirst(nav)) return;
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
