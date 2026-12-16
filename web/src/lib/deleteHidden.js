// Verzögertes Löschen (L-W05, G03 A): Stand in `tl-delete-wait`, ohne weitere Abhängigkeiten, damit Listen
// (stats.js, SessionList) ihn lesen können. Ausführen und Rückgängig: deleteWait.js.
export const WAIT_KEY = 'tl-delete-wait';
const GONE_MAX = 50;

/** { wait: [{ kind: 'session'|'activity'|'photo', id, due }], gone: [id] } */
export function readWait() {
	try {
		const v = JSON.parse(localStorage.getItem(WAIT_KEY) || 'null');
		return { wait: Array.isArray(v?.wait) ? v.wait.filter((x) => x?.id) : [], gone: Array.isArray(v?.gone) ? v.gone.filter(Boolean) : [] };
	} catch {
		return { wait: [], gone: [] };
	}
}

const listeners = new Set();
/** Benachrichtigt Listen, wenn sich die Warteliste ändert. */
export const onDeleteWait = (f) => { listeners.add(f); return () => listeners.delete(f); };

export function writeWait(v) {
	const out = { wait: v.wait, gone: v.gone.slice(-GONE_MAX) };
	try {
		if (!out.wait.length && !out.gone.length) localStorage.removeItem(WAIT_KEY);
		else localStorage.setItem(WAIT_KEY, JSON.stringify(out));
	} catch { /* voll */ }
	for (const f of listeners) f(out);
}

/** IDs, die gerade auf das Löschen warten (Listen blenden sie aus). */
export const hiddenIds = () => new Set(readWait().wait.map((x) => x.id));
/** Wartend oder schon gelöscht: für Listen, die ihren Serverstand nach dem Löschen nicht neu laden (Fotos). */
export const removedIds = () => {
	const v = readWait();
	return new Set([...v.wait.map((x) => x.id), ...v.gone]);
};
/** Auf diesem Gerät gelöscht (L-V26: nur dann „wurde gelöscht“). */
export const deletedHere = (id) => !!id && (readWait().gone.includes(id) || readWait().wait.some((x) => x.id === id));
/** Löschen, die noch am Server ausstehen (zählen wie wartende Uploads). */
export const pendingDeletes = () => readWait().wait.length;
