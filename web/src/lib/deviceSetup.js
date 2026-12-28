// Neues Gerät (L-Z16): Nach einer Anmeldung auf einem Gerät ohne Gerätedaten (Ton, Pulsgurt, Mitteilungen …) merkt sich
// die App, welche Bereiche hier noch einzurichten sind. Die Einstellungen fordern an der Zeile „Mitteilungen“ dazu auf (seit 28. 12. 2026 nur dort, vorher an drei Zeilen),
// Start zeigt einmal eine Hinweiszeile. Ein Bereich gilt als erledigt, sobald dort ein Gerätewert gesetzt ist bzw. er
// von Hand erledigt wurde; „Später“ beendet alles. Gerätedaten (DEVICE_KEYS): bleiben beim Abmelden.
const KEY = 'tl-device-setup';

/** Bereiche der Einstellungen mit ihren Gerätewerten (Schlüssel in localStorage). */
export const DEVICE_AREAS = {
	mitteilungen: ['tl-local-notify'],
	studio: ['tl-sound', 'tl-sound-warn', 'tl-speech'],
	puls: ['tl-hr-device', 'tl-health']
};
export const NEW_DEVICE_TEXT = 'Neues Gerät: Mitteilungen einrichten';

function storage() {
	try { return globalThis.localStorage ?? null; } catch { return null; }
}
function read() {
	try {
		const v = JSON.parse(storage()?.getItem(KEY) || 'null');
		return v && Array.isArray(v.open) ? { open: v.open.filter((a) => a in DEVICE_AREAS), hint: v.hint !== false } : null;
	} catch {
		return null;
	}
}
function write(v) {
	const ls = storage();
	if (!ls) return;
	if (!v || !v.open.length) ls.removeItem(KEY);
	else ls.setItem(KEY, JSON.stringify(v));
}
const isSet = (k) => storage()?.getItem(k) != null;
const allKeys = () => Object.values(DEVICE_AREAS).flat();

/**
 * Nach der Anmeldung aufrufen: Hat dieses Gerät noch keinen Gerätewert (und keine Mitteilungen über Web Push,
 * pushOn), merkt es sich alle Bereiche als offen. Ergebnis: ob es als neu gilt.
 */
export function markIfNewDevice({ pushOn = false } = {}) {
	if (pushOn || allKeys().some(isSet)) return false;
	write({ open: Object.keys(DEVICE_AREAS), hint: true });
	return true;
}

/** Offene Bereiche; pushOn erledigt „Mitteilungen“ (Web Push hat keinen eigenen Schlüssel). */
export function openAreas({ pushOn = false } = {}) {
	const v = read();
	if (!v) return [];
	const open = v.open.filter((a) => !(a === 'mitteilungen' && pushOn) && !DEVICE_AREAS[a].some(isSet));
	if (open.length !== v.open.length) write({ ...v, open });
	return open;
}

/** Bereich von Hand erledigt (z. B. Mitteilungen bewusst aus gelassen). */
export function doneArea(area) {
	const v = read();
	if (v) write({ ...v, open: v.open.filter((a) => a !== area) });
}

/** Hinweiszeile auf Start: nur einmal, solange die Mitteilungen offen sind (dorthin führt „Einrichten“). */
export const showStartHint = (opts) => !!read()?.hint && openAreas(opts).includes('mitteilungen');

/** „Später“: Hinweis und Markierungen enden. „Einrichten“: nur die Zeile auf Start endet. */
export const dismissDeviceSetup = () => write(null);
export function hideStartHint() {
	const v = read();
	if (v) write({ ...v, hint: false });
}
