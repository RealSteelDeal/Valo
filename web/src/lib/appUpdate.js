// Updates der Web-App: Die installierte Web-App (iOS-Home-Bildschirm) wird meist nur aus dem Hintergrund
// fortgesetzt und lädt von selbst nie neu. Die Seite prüft deshalb beim Start, beim Zurückkehren in den
// Vordergrund und bei „online“ die Version (SvelteKit `updated.check()` gegen /_app/version.json) und lädt neu,
// sobald es sicher ist. Nie in der iPhone-App: Dort ist der Build gebündelt, Updates kommen über TestFlight.
// Rein bis auf die Verdrahtung in watchAppUpdate (Abhängigkeiten werden übergeben).

/** Höchstens eine Versionsprüfung je Minute (G). */
export const CHECK_GAP_MS = 60_000;
/** Höchstens ein automatisches Neuladen je 5 Minuten, damit ein veralteter Zwischenstand keine Schleife auslöst (G). */
export const RELOAD_GAP_MS = 5 * 60_000;
export const RELOAD_KEY = 'tl-update-reload';

/**
 * Seiten mit Eingaben, die ein Neuladen verlieren würde (Einheit, Bearbeiten/Nachtragen, Routineneditor,
 * Trainingsprofil, Auswahl in „Plan aktualisieren“): dort nie neu laden, auch ohne erkennbare Änderung (G).
 */
export const GUARDED_PATHS = ['/einheit', '/einheiten/bearbeiten', '/koerper/aktivitaet', '/plan/routine', '/plan/aktualisieren', '/einstellungen/training', '/einstellungen/sicherheit', '/willkommen'];

const norm = (path) => (path.length > 1 ? path.replace(/\/+$/, '') : path);
export const guardedPath = (path) => GUARDED_PATHS.includes(norm(path || '/'));

/**
 * Warum gerade nicht neu geladen werden darf (Text für Tests und Fehlersuche), sonst null.
 * st: { native, path, running (laufende Einheit), uploading (Outbox-Upload), saving (laufender Schreibzugriff am
 *       Server, ein Neuladen bräche ihn ab), sheet (offenes Sheet), typing (Fokus in einer Eingabe),
 *       unsaved (eingetippte, noch nicht gespeicherte Werte: Formular mit `data-unsaved`), toast (Rückgängig-Hinweis sichtbar) }
 */
export function reloadBlocker(st) {
	if (st.native) return 'native';
	if (st.running) return 'running';
	if (st.uploading) return 'uploading';
	if (st.saving) return 'saving';
	if (guardedPath(st.path)) return 'page';
	if (st.sheet) return 'sheet';
	if (st.typing) return 'typing';
	if (st.unsaved) return 'unsaved';
	if (st.toast) return 'toast';
	return null;
}

export const safeToReload = (st) => reloadBlocker(st) === null;

/** Ist eine neue Prüfung fällig? last = Zeitpunkt der letzten Prüfung (0 = noch keine). */
export const checkDue = (last, now, gap = CHECK_GAP_MS) => !last || now - last >= gap;

/** Darf automatisch neu geladen werden, oder lag das letzte automatische Neuladen zu kurz zurück? */
export const reloadAllowed = (lastReload, now, gap = RELOAD_GAP_MS) => !lastReload || now - lastReload < 0 || now - lastReload >= gap;

/**
 * Wandelt eine SvelteKit-Navigation in einen vollständigen Seitenaufruf um, wenn ein Update wartet
 * (nächster sicherer Moment). Nur Links und goto: Zurück-Gesten (popstate) bleiben SvelteKit überlassen,
 * die Seite lädt danach über afterNavigate neu.
 */
export const fullNavigation = ({ pending, type, willUnload, sameOrigin, state }) =>
	!!pending && !willUnload && sameOrigin && (type === 'link' || type === 'goto') && safeToReload(state);

/**
 * Verdrahtung (Browser). deps: { check: () => Promise<boolean> (updated.check), isUpdated: () => boolean,
 * state: () => Zustand für reloadBlocker, reload: () => void, now?: () => number, storage?: Storage }.
 * Liefert { run(reason), maybeReload() }: run prüft gedrosselt und lädt neu, wenn sicher; maybeReload lädt neu,
 * wenn ein Update schon erkannt ist (z. B. nach einer Navigation weg von einer geschützten Seite).
 */
export function appUpdater({ check, isUpdated, state, reload, now = Date.now, storage = globalThis.sessionStorage }) {
	let last = 0;
	let busy = false;
	const lastReload = () => {
		try { return Number(storage?.getItem(RELOAD_KEY)) || 0; } catch { return 0; }
	};
	function maybeReload() {
		if (!isUpdated() || !safeToReload(state())) return false;
		const t = now();
		if (!reloadAllowed(lastReload(), t)) return false;
		try { storage?.setItem(RELOAD_KEY, String(t)); } catch { /* gesperrt */ }
		reload();
		return true;
	}
	async function run() {
		if (state().native) return false;
		if (isUpdated()) return maybeReload();
		const t = now();
		if (busy || !checkDue(last, t)) return false;
		busy = true;
		last = t;
		try {
			if (!(await check())) return false;
		} catch {
			return false;
		} finally {
			busy = false;
		}
		return maybeReload();
	}
	return { run, maybeReload };
}
