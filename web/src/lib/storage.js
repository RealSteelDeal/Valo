// Schreiben in localStorage mit Verhalten bei vollem Speicher (A5, SYNC-06). Ohne Importe, damit Outbox, laufende
// Einheit, Abgleich und Kontofelder es ohne Kreis nutzen; `outbox.js` gibt alles weiter.

/** Text, wenn der Speicher des Geräts voll ist (Fehler mit `code: 'full'`, Korrektur A5). */
export const FULL_TEXT = 'Speicher auf dem Gerät voll – nicht gespeichert. Bitte mit Netz noch einmal versuchen, dann lädt die App Wartendes hoch und macht Platz.';

/**
 * In localStorage schreiben; ist der Speicher voll, erst den Auswertungs-Cache `tl-stats` verwerfen (reiner Cache, kommt
 * mit dem nächsten Abruf wieder) und noch einmal. Scheitert auch das, Fehler mit `code: 'full'` statt still nichts.
 */
export function storeOrFree(key, value) {
	try {
		localStorage.setItem(key, value);
		return;
	} catch { /* voll: Cache verwerfen */ }
	try {
		localStorage.removeItem('tl-stats');
		localStorage.setItem(key, value);
	} catch {
		throw Object.assign(new Error('full'), { code: 'full' });
	}
}

const fullListeners = new Set();
const pageListeners = new Set();
/**
 * Empfänger für „Speicher voll“ bei stillen Schreibzugriffen (`storeQuiet`); `fn(key)`. Gibt die Abmeldung zurück.
 * `page: true`: Seite mit eigenem Hinweis-Platz (Einheit); solange eine solche angemeldet ist, meldet nur sie, damit
 * der Hinweis des Layouts nicht über ihrem Rückgängig-Hinweis liegt.
 */
export function onStorageFull(fn, { page = false } = {}) {
	const set = page ? pageListeners : fullListeners;
	set.add(fn);
	return () => set.delete(fn);
}
const fullKeys = new Map();
/** Bleibt der Speicher voll, kommt der Hinweis frühestens nach dieser Zeit wieder (in der Einheit schließt ihn die nächste Handlung). */
export const FULL_AGAIN_MS = 60_000;
/** So lange steht der Hinweis (zwei Sätze, länger als ein Rückgängig-Hinweis). */
export const FULL_HINT_MS = 8000;
/**
 * Wie `storeOrFree`, aber ohne Fehler: false, wenn der Speicher voll ist (SYNC-06). Für Stellen, die niemand abfängt
 * (laufende Einheit, Abgleich-Stand, Kontofelder): Die Empfänger aus `onStorageFull` zeigen dann einen Hinweis, je
 * Schlüssel höchstens einmal je Minute, nach einem geglückten Schreibzugriff sofort wieder.
 */
export function storeQuiet(key, value) {
	try {
		storeOrFree(key, value);
		fullKeys.delete(key);
		return true;
	} catch {
		const now = Date.now();
		const any = pageListeners.size + fullListeners.size > 0; // ohne Empfänger (vor dem Start des Layouts) nichts als gemeldet merken
		if (any && (!fullKeys.has(key) || now - fullKeys.get(key) >= FULL_AGAIN_MS)) {
			fullKeys.set(key, now);
			(pageListeners.size ? pageListeners : fullListeners).forEach((f) => f(key));
		}
		return false;
	}
}
/** Text, wenn die laufende Einheit nicht mehr auf das Gerät passt (SYNC-06, T4). */
export const LIVE_FULL_TEXT = 'Speicher auf dem Gerät voll – deine Eingaben bleiben nur, solange die App offen ist. Mit Netz lädt die App Wartendes hoch und macht Platz.';
/** Hinweistext je Schlüssel für `onStorageFull`. */
export const fullTextFor = (key) => (key === 'tl-live' ? LIVE_FULL_TEXT : FULL_TEXT);
