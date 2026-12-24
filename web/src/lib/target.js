// Ziele aus der Adresse (Parameter `ziel`, Anker): nur eigene Pfade und nur bekannte Namen.

/**
 * Ziel nach einem Zwischenbildschirm: nur ein Pfad der eigenen Herkunft, sonst „/“ (kein offener Weiterleiter).
 * Geprüft wird über `URL`, wie der Browser die Angabe liest: „/\\fremd.example“ und „//fremd.example“ zeigen dort
 * auf eine andere Herkunft. `deny` sind Pfad-Anfänge, die nie Ziel sind (der Bildschirm selbst).
 */
export function safeTarget(raw, deny = ['/einwilligung']) {
	const z = String(raw || '');
	if (!z.startsWith('/')) return '/';
	// Gegen eine feste Basis lesen: In der iPhone-App (`capacitor://localhost`) ist `URL.origin` laut Standard „null“,
	// ein Vergleich mit `location.origin` verwürfe dort jedes Ziel.
	const BASE = 'https://valo.invalid';
	let u;
	try {
		u = new URL(z, BASE);
	} catch {
		return '/';
	}
	if (u.origin !== BASE) return '/';
	if (deny.some((d) => u.pathname === d || u.pathname.startsWith(`${d}/`))) return '/';
	return u.pathname + u.search + u.hash;
}

/** Name aus dem Anker der Adresse; ein kaputt kodierter Anker („#%“) ergibt leer statt eines Fehlers. */
export function hashId(hash) {
	try {
		return decodeURIComponent(String(hash || '').replace(/^#/, ''));
	} catch {
		return '';
	}
}
