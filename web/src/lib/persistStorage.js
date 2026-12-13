// Dauerhafter Speicher (Storage API, iOS ab 15.2): bittet den Browser, die Daten dieser Seite nicht von selbst
// aufzuräumen, wenn das Gerät knapp wird. Schützt Warteschlangen (ungesendete Einheiten, Fotos) und den Schlüssel
// der geschützten Angaben (W1, 13. 12. 2026). Einmal je Start, nur angemeldet; der Browser entscheidet selbst.

let asked = false;
/** Gibt true zurück, wenn der Speicher dauerhaft ist (schon war oder jetzt gewährt), sonst false. */
export async function persistStorage(storage = globalThis.navigator?.storage) {
	if (!storage?.persist) return false;
	try {
		if (await storage.persisted?.()) return true;
		if (asked) return false;
		asked = true;
		return (await storage.persist()) === true;
	} catch {
		return false;
	}
}

export const resetPersistAsked = () => { asked = false; };
