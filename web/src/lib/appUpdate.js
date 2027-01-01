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
 * Trainingsprofil, „Einheiten übernehmen“, Auswahl in „Plan aktualisieren“): dort nie neu laden, auch ohne erkennbare Änderung (G).
 */
export const GUARDED_PATHS = ['/einheit', '/einheiten/bearbeiten', '/koerper/aktivitaet', '/intervall', '/plan/routine', '/plan/aktualisieren', '/plan/woche', '/einstellungen/training', '/einstellungen/sicherheit', '/einstellungen/daten/import', '/willkommen', '/registrieren'];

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
	// Eine laufende Einheit hindert nicht: Die Seite wird ohnehin verlassen, die Einheit liegt im Speicher des Geräts.
	// Sonst lud die alte App nach „Heute machen“ die Einheit-Seite aus dem alten Stand nach, den es am Server nicht mehr
	// gibt, und blieb stehen (Lukas 19. 12. 2026).
	!!pending && !willUnload && sameOrigin && (type === 'link' || type === 'goto') && safeToReload({ ...state, running: false });

/** Fehler beim Nachladen eines Programmteils (alter Stand, Datei am Server schon ersetzt), je Browser anders formuliert. */
export const chunkFailed = (err) => /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Unable to preload CSS/i.test(String(err?.message ?? err ?? ''));

/** Höchstens ein Neuladen nach einem gescheiterten Nachladen je Minute (G), sonst bliebe ein Fehler als Schleife stehen. */
export const CHUNK_GAP_MS = 60_000;
let navTarget = '';
/** Ziel der laufenden Navigation (Layout, beforeNavigate): Dorthin lädt `chunkReload` neu, wenn das Nachladen scheitert. */
export const noteNavTarget = (href) => { navTarget = href || ''; };

/**
 * Gescheitertes Nachladen: das Ziel als vollständigen Seitenaufruf öffnen (holt den neuen Stand). Nur mit Netz, nie in der iPhone-App
 * (gebündelter Build). true = neu geladen.
 */
export function chunkReload(err, { native = false, online = globalThis.navigator?.onLine !== false, assign = (url) => globalThis.location.assign(url), here = globalThis.location?.href, now = Date.now, storage = globalThis.sessionStorage } = {}) {
	// Ohne Netz bleibt die Fehlerseite „Ohne Netz nicht verfügbar“ (Neuladen zeigte nur die Fehlerseite des Browsers)
	if (native || !online || !chunkFailed(err)) return false;
	let last = 0;
	try { last = Number(storage?.getItem(RELOAD_KEY)) || 0; } catch { /* gesperrt */ }
	const t = now();
	if (!reloadAllowed(last, t, CHUNK_GAP_MS)) return false;
	try { storage?.setItem(RELOAD_KEY, String(t)); } catch { /* gesperrt */ }
	assign(navTarget || here);
	navTarget = '';
	return true;
}

/** So lange wartet ein Neuladen höchstens auf den neuen Service Worker (G). */
export const SW_WAIT_MS = 10_000;
/** Ergebnisse von `swFresh`, nach denen ein Neuladen den neuen Stand bringt. */
export const SW_READY = ['none', 'current', 'taken'];
/**
 * Vor einem Neuladen wegen einer neuen Version (Code-Review 23. 12. 2026, SW-02): den neuen Service Worker holen und
 * warten, bis er die Seite übernommen hat. Sonst lieferte der alte nach dem Neuladen wieder die alte Start-Seite, und
 * die Sperre (`RELOAD_GAP_MS`) hielt den alten Stand weitere 5 Minuten. Scheitert nie; → 'none' (kein Service Worker),
 * 'current' (schon der neue), 'taken' (übernommen), 'late' (Zeit um), 'failed'.
 */
export async function swFresh({ sw = globalThis.navigator?.serviceWorker, wait = SW_WAIT_MS } = {}) {
	if (!sw?.getRegistration) return 'none';
	let timer;
	const late = new Promise((resolve) => { timer = setTimeout(() => resolve('late'), wait); });
	const work = (async () => {
		const reg = await sw.getRegistration();
		if (!reg) return 'none';
		const before = sw.controller;
		const taken = new Promise((resolve) => sw.addEventListener('controllerchange', () => resolve('taken'), { once: true }));
		await reg.update();
		if (sw.controller !== before) return 'taken';
		const next = reg.installing || reg.waiting;
		if (!next) return 'current';
		// Installation gescheitert (Speicher voll, Netz weg): nicht bis zur Zeitgrenze warten
		const failed = new Promise((resolve) => next.addEventListener?.('statechange', () => { if (next.state === 'redundant') resolve('failed'); }));
		return Promise.race([taken, failed]);
	})().catch(() => 'failed');
	try { return await Promise.race([work, late]); } finally { clearTimeout(timer); }
}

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
