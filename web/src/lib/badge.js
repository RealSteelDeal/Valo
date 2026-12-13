// Zahl am App-Symbol (Badging API; iOS ab 16.4 nur als Home-Bildschirm-App und nur mit erlaubten Mitteilungen):
// wie viele gespeicherte Einheiten, Aktivitäten und Fotos noch nicht am Server sind (W1, 13. 12. 2026). Nach dem
// Hochladen bzw. beim Abmelden verschwindet sie. Keine eigenen Daten: liest nur die Warteschlangen.
import { readOutbox, onOutbox } from './outbox.js';
import { readActivityQueue, onActivityQueue } from './activityOutbox.js';
import { readPhotoQueue, onPhotoQueue } from './photoQueue.js';

/** Anzahl für das Symbol aus den drei Warteschlangen (Einträge mit und ohne Fehler zählen gleich). */
export const pendingCount = ({ units = [], activities = [], photos = [] } = {}) =>
	(Array.isArray(units) ? units.length : 0) + (Array.isArray(activities) ? activities.length : 0) + (Array.isArray(photos) ? photos.length : 0);

/** Setzt bzw. löscht die Zahl; still, wo der Browser es nicht kann. Test-Hook globalThis.__tlBadge(n). */
export function showBadge(n, nav = globalThis.navigator) {
	try {
		if (globalThis.__tlBadge) return globalThis.__tlBadge(n);
		if (n > 0) nav?.setAppBadge?.(n)?.catch?.(() => {});
		else nav?.clearAppBadge?.()?.catch?.(() => {});
	} catch { /* ohne Zahl weiter */ }
}

const supported = () => !!globalThis.__tlBadge || typeof globalThis.navigator?.setAppBadge === 'function';

let last = null;
/** Liest die Warteschlangen und aktualisiert die Zahl, wenn sie sich geändert hat. `signedIn` = false löscht sie. */
export async function syncBadge(signedIn = true) {
	if (!supported()) return;
	let n = 0;
	if (signedIn) {
		let photos = [];
		try { photos = await readPhotoQueue(); } catch { /* IndexedDB gesperrt */ }
		n = pendingCount({ units: readOutbox(), activities: readActivityQueue(), photos });
	}
	if (n === last) return;
	last = n;
	showBadge(n);
}

/** Im Layout: hört auf die Warteschlangen; gibt eine Funktion zum Abmelden der Listener zurück. */
export function installBadge(signedIn) {
	if (!supported()) return () => {};
	let t;
	const sync = () => { clearTimeout(t); t = setTimeout(() => syncBadge(signedIn()), 300); };
	const offs = [onOutbox(sync), onActivityQueue(sync), onPhotoQueue(sync)];
	syncBadge(signedIn());
	return () => { clearTimeout(t); offs.forEach((f) => f()); };
}

export const resetBadgeCache = () => { last = null; };
