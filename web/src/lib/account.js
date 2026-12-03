// Lokale Daten (localStorage „tl-*“) gehören einem Konto. Meldet sich ein anderes Konto an, wird
// alles Kontobezogene gelöscht, sonst sähe es fremde Daten und lüde fremde Einheiten hoch.
// Gerätebezogene Einstellungen (gekoppelter Pulsgurt, Health-, Mitteilungs- und Ton-Schalter) bleiben.

const OWNER = 'tl-owner';
const DEVICE_KEYS = new Set([OWNER, 'tl-hr-device', 'tl-health', 'tl-local-notify', 'tl-sound', 'tl-sound-warn']);

function storage() {
	try { return globalThis.localStorage ?? null; } catch { return null; }
}

/**
 * Löscht alle kontobezogenen Einträge; gibt die Anzahl zurück. Beim Abmelden bleibt der Besitzer
 * stehen (keepOwner): Schreibt ein noch laufender Upload danach etwas zurück, gehört es weiter dem
 * alten Konto und wird bei der Anmeldung eines anderen gelöscht.
 */
export function clearAccountData({ keepOwner = false } = {}) {
	const ls = storage();
	if (!ls) return 0;
	const keys = [];
	for (let i = 0; i < ls.length; i++) {
		const k = ls.key(i);
		if (k?.startsWith('tl-') && !DEVICE_KEYS.has(k)) keys.push(k);
	}
	keys.forEach((k) => ls.removeItem(k));
	if (!keepOwner) ls.removeItem(OWNER);
	return keys.length;
}

/** Nach dem Anmelden: true, wenn Daten eines anderen Kontos entfernt wurden (dann neu laden). */
export function claimDevice(uid) {
	const ls = storage();
	if (!ls || !uid) return false;
	const owner = ls.getItem(OWNER);
	const switched = !!owner && owner !== uid;
	if (switched) clearAccountData();
	ls.setItem(OWNER, uid);
	return switched;
}
