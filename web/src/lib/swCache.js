// Caches des Service Workers (rein, für Tests getrennt von service-worker.js).
// Stände heißen `shell-<version>`; die Version ist der Zeitstempel des Builds (SvelteKit-Standard).

export const PREFIX = 'shell-';
/**
 * Übungsbilder (/media/, etwa 5,7 MB) und Stockfotos (/fotos/, etwa 1 MB, 18. 12. 2026) liegen nicht im Vorab-Cache
 * eines Stands, sondern kommen beim ersten Ansehen in einen eigenen Cache, der Stände überdauert; die Prüfsumme im
 * Query (`?v=`) trennt geänderte Dateien. Seit 23. 12. 2026 holt Start Übungsbilder vorab (seit 1. 1. 2027 nach und
 * nach alle, nie Fotos) über normale Anfragen (mediaWarm.js), sie landen auf demselben Weg hier.
 */
export const MEDIA_CACHE = 'media';
export const isMediaPath = (path) => path.startsWith('/media/') || path.startsWith('/fotos/');
/**
 * Startbilder des iPhones (/splash/, R6): holt iOS nur beim Hinzufügen zum Home-Bildschirm, offline braucht sie
 * niemand – sie kämen sonst bei jedem Stand in den Vorab-Cache.
 */
export const isSplashPath = (path) => path.startsWith('/splash/');
/** Bilder der Mails (/mail/): holt nur das Mailprogramm vom Server, die App braucht sie nie. */
export const isMailPath = (path) => path.startsWith('/mail/');
/** Vorab-Cache eines Stands: alle statischen Dateien außer Übungsbildern, Stockfotos, Startbildern und Bildern der Mails. */
export const precacheFiles = (files) => files.filter((f) => !isMediaPath(f) && !isSplashPath(f) && !isMailPath(f));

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
 * `ignoreVary`: Der Server schreibt `Vary: Origin` an jede Datei. Vorab geholt wird ohne `Origin`, Module fordert die Seite
 * mit `Origin` an; ohne die Angabe gälte die Datei als fehlend und die App startete ohne Netz nicht (30. 12. 2026).
 */
export async function cachedResponse(storage, current, req) {
	const own = await (await storage.open(current)).match(req, { ignoreVary: true });
	return own || (await storage.match(req, { ignoreVary: true })) || null;
}

/**
 * Nur echte Bild- bzw. Textdateien merken: Eine fehlende Datei beantwortet ein Server ohne 404 für /media/ (z. B.
 * ein älteres Backend) mit der index.html und Status 200 – die darf nicht dauerhaft als „Bild“ im Cache landen.
 */
export function cacheableMedia(path, res) {
	if (!res?.ok) return false;
	const type = (res.headers?.get?.('content-type') || '').toLowerCase();
	if (path.endsWith('.svg')) return type.includes('image/svg+xml');
	return !!type && !type.includes('text/html');
}

/**
 * Übungsbild: aus dem Bilder-Cache, sonst aus dem Netz und dann gemerkt (nur `cacheableMedia`). Ältere Stände
 * derselben Datei (anderes `?v=`) fallen dabei weg. Ohne Netz und ohne Cache bleibt der Fehler (die Hilfe zeigt
 * dann den Hinweis).
 */
export async function mediaResponse(storage, req, fetcher) {
	// Cache gesperrt oder voll (Code-Review 23. 12. 2026, SW-07): Das Bild kommt trotzdem, nur ohne Merken.
	let cache = null;
	try {
		cache = await storage.open(MEDIA_CACHE);
		const hit = await cache.match(req, { ignoreVary: true });
		if (hit) return hit;
	} catch { cache = null; }
	const res = await fetcher(req);
	if (cache && cacheableMedia(new URL(req.url, 'http://x').pathname, res)) {
		try {
			const copy = res.clone();
			const old = await cache.keys(req, { ignoreSearch: true, ignoreVary: true });
			await Promise.all(old.map((k) => cache.delete(k, { ignoreVary: true })));
			await cache.put(req, copy);
		} catch { /* voll: beim nächsten Ansehen wieder aus dem Netz */ }
	}
	return res;
}

/**
 * Navigation auf eine Datei statt auf eine Seite der App (SW-01: „Lizenztext“, Bilder in neuem Tab): Dateien des
 * Stands bzw. ein Pfad mit Dateiendung im letzten Teil. Seiten der App haben nie einen Punkt im Pfad.
 */
export const isFilePath = (path, known = new Set()) => known.has(path) || /\.[a-z0-9]{1,8}$/i.test(path.split('/').pop() || '');
