// Caches des Service Workers (rein, für Tests getrennt von service-worker.js).
// Stände heißen `shell-<version>`; die Version ist der Zeitstempel des Builds (SvelteKit-Standard).

export const PREFIX = 'shell-';
/**
 * Übungsbilder (/media/, etwa 2 MB) liegen nicht im Vorab-Cache eines Stands, sondern kommen beim ersten Ansehen in
 * einen eigenen Cache, der Stände überdauert; die Prüfsumme im Query (`?v=`) trennt geänderte Dateien.
 */
export const MEDIA_CACHE = 'media';
export const isMediaPath = (path) => path.startsWith('/media/');
/** Vorab-Cache eines Stands: alle statischen Dateien außer den Übungsbildern. */
export const precacheFiles = (files) => files.filter((f) => !isMediaPath(f));

const versionOf = (key) => Number(key.slice(PREFIX.length)) || 0;

/**
 * Welche Caches beim Aktivieren weg dürfen: alle außer dem eigenen Stand und dem unmittelbar vorigen (höchste
 * Version unter den übrigen `shell-*`). Den vorigen braucht eine noch offene alte Seite für ihre Chunks, die es
 * am Server nach dem Ausrollen nicht mehr gibt. Der Bilder-Cache bleibt, fremde Caches (ohne Präfix) fallen weg.
 */
export function cachesToDelete(keys, current) {
	const shells = keys.filter((k) => k.startsWith(PREFIX) && k !== current).sort((a, b) => versionOf(a) - versionOf(b));
	const keep = new Set([current, shells.at(-1), MEDIA_CACHE]);
	return keys.filter((k) => !keep.has(k));
}

/**
 * Antwort aus dem Cache: erst der eigene Stand, dann jeder andere (voriger Stand), sonst null.
 * Nicht `caches.match` allein: Es durchsucht die Caches in der Reihenfolge ihres Anlegens, für Dateien ohne
 * Hash im Namen (Manifest, Icons, Schriften) gewänne sonst der vorige Stand.
 */
export async function cachedResponse(storage, current, req) {
	const own = await (await storage.open(current)).match(req);
	return own || (await storage.match(req)) || null;
}

/**
 * Übungsbild: aus dem Bilder-Cache, sonst aus dem Netz und dann gemerkt. Ältere Stände derselben Datei (anderes
 * `?v=`) fallen dabei weg. Ohne Netz und ohne Cache bleibt der Fehler (die Hilfe zeigt dann den Platzhalter).
 */
export async function mediaResponse(storage, req, fetcher) {
	const cache = await storage.open(MEDIA_CACHE);
	const hit = await cache.match(req);
	if (hit) return hit;
	const res = await fetcher(req);
	if (res.ok) {
		const old = await cache.keys(req, { ignoreSearch: true });
		await Promise.all(old.map((k) => cache.delete(k)));
		await cache.put(req, res.clone());
	}
	return res;
}
