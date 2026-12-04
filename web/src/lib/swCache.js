// Caches des Service Workers (rein, für Tests getrennt von service-worker.js).
// Stände heißen `shell-<version>`; die Version ist der Zeitstempel des Builds (SvelteKit-Standard).

export const PREFIX = 'shell-';

const versionOf = (key) => Number(key.slice(PREFIX.length)) || 0;

/**
 * Welche Caches beim Aktivieren weg dürfen: alle außer dem eigenen Stand und dem unmittelbar vorigen (höchste
 * Version unter den übrigen `shell-*`). Den vorigen braucht eine noch offene alte Seite für ihre Chunks, die es
 * am Server nach dem Ausrollen nicht mehr gibt. Fremde Caches (ohne Präfix) fallen ebenfalls weg.
 */
export function cachesToDelete(keys, current) {
	const shells = keys.filter((k) => k.startsWith(PREFIX) && k !== current).sort((a, b) => versionOf(a) - versionOf(b));
	const keep = new Set([current, shells.at(-1)]);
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
