// Standort für die Studio-Erkennung: in der iPhone-App über das native Modul „Place“ (Core Location, „Beim
// Verwenden“, ein einzelner Wert), im Browser über die Geolocation-API. Im Browser fragt `locate` nur, wenn die
// Freigabe schon erteilt ist bzw. der Aufruf aus einem Tipp kommt (`ask`): nie ein Rechte-Dialog beim Laden.
// Das Ergebnis geht nur an `studio.js`; hier wird nichts gespeichert und nichts protokolliert.
import { isNative, hasPlugin } from './platform.js';
import { placeState, readStudio, CHECK_EVERY_MS } from './studio.js';

let native = null;
async function plugin() {
	if (globalThis.__tlPlace) return globalThis.__tlPlace;
	if (!hasPlugin('Place')) return null;
	if (!native) {
		const { registerPlugin } = await import('@capacitor/core');
		native = registerPlugin('Place');
	}
	return native;
}

export const placeNative = () => !!globalThis.__tlPlace || isNative();
export const placeSupported = (w = globalThis) => placeNative() || typeof w.navigator?.geolocation?.getCurrentPosition === 'function';

const NATIVE_AUTH = { whenInUse: 'granted', always: 'granted', denied: 'denied', restricted: 'denied', notDetermined: 'prompt' };

/** Freigabe → { auth: 'granted' | 'prompt' | 'denied' | 'unknown', precise }. Löst nie einen Dialog aus. */
export async function placeAuth(w = globalThis) {
	const p = await plugin();
	if (p) {
		try {
			const s = await p.status();
			return { auth: NATIVE_AUTH[s.auth] || 'unknown', precise: s.precise !== false };
		} catch { return { auth: 'unknown', precise: true }; }
	}
	try {
		const s = await w.navigator.permissions.query({ name: 'geolocation' });
		return { auth: ['granted', 'prompt', 'denied'].includes(s.state) ? s.state : 'unknown', precise: true };
	} catch { return { auth: 'unknown', precise: true }; }
}

/** Freigabe anfragen (nur aus einem Tipp, nach der Erklärkarte). Im Browser fragt erst `locate({ ask: true })`. */
export async function requestPlace() {
	const p = await plugin();
	if (!p) return placeAuth();
	try {
		const s = await p.request();
		return { auth: NATIVE_AUTH[s.auth] || 'unknown', precise: s.precise !== false };
	} catch { return { auth: 'unknown', precise: true }; }
}

function browserFix(w, { precise }) {
	return new Promise((resolve, reject) => {
		w.navigator.geolocation.getCurrentPosition(
			(pos) => resolve({ lat: pos.coords.latitude, lon: pos.coords.longitude, accuracy: pos.coords.accuracy }),
			() => reject(new Error('Standort nicht verfügbar')),
			precise ? { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 } : { enableHighAccuracy: false, maximumAge: 120000, timeout: 10000 }
		);
	});
}

/**
 * Ein Standort { lat, lon, accuracy } oder null. `precise` nur beim Merken; `ask` erlaubt den Rechte-Dialog des
 * Browsers (Tipp des Nutzers), sonst gibt es im Browser nur bei erteilter Freigabe einen Wert.
 */
export async function locate({ precise = false, ask = false, w = globalThis } = {}) {
	const p = await plugin();
	try {
		if (p) {
			const f = await p.locate({ precise });
			return { lat: Number(f.lat), lon: Number(f.lon), accuracy: Number(f.accuracy) };
		}
		if (typeof w.navigator?.geolocation?.getCurrentPosition !== 'function') return null;
		if (!ask && (await placeAuth(w)).auth !== 'granted') return null;
		return await browserFix(w, { precise });
	} catch { return null; }
}

/** Einmalig die volle Genauigkeit anfragen (iPhone-App mit „Genauer Standort“ aus), nur beim Merken. */
export async function fullAccuracy() {
	const p = await plugin();
	if (!p?.fullAccuracy) return;
	await p.fullAccuracy().catch(() => {});
}

/**
 * Beim Merken: bis zu drei Versuche in höchstens 20 s, der erste Wert mit Genauigkeit bis `max` Metern gewinnt.
 * → { fix } oder { fix: null, best } (bester ungenauer Wert für den Hinweistext).
 */
export async function locateForSave({ max, tries = 3, budgetMs = 20000, w = globalThis, clock = () => Date.now() } = {}) {
	const end = clock() + budgetMs;
	let best = null;
	for (let i = 0; i < tries && clock() < end; i++) {
		const fix = await locate({ precise: true, ask: true, w });
		if (!fix) continue;
		if (fix.accuracy <= max) return { fix, best: fix };
		if (!best || fix.accuracy < best.accuracy) best = fix;
	}
	return { fix: null, best };
}

let cache = { at: 0, state: 'unknown' };
let pending = null;
let gen = 0;

/**
 * Prüfung beim Öffnen: `inside | away | unknown`. Nur mit Schalter an, gemerktem Ort und erteilter Freigabe; höchstens
 * alle 5 Minuten, das Ergebnis bleibt nur im Speicher. Der Standort verlässt diese Funktion nicht.
 */
export async function checkStudio({ force = false, w = globalThis, now = Date.now() } = {}) {
	const { on, place } = readStudio();
	if (!on || !place) return 'unknown';
	if (!force && cache.at && now - cache.at < CHECK_EVERY_MS && now >= cache.at) return cache.state;
	// zwei Stellen einer Seite fragen gleichzeitig: ein Standort genügt
	const g = gen;
	pending ||= (async () => {
		try {
			if ((await placeAuth(w)).auth !== 'granted') return 'unknown';
			const fix = await locate({ w });
			const state = placeState(place, fix);
			// inzwischen „Ort vergessen“ oder neu gemerkt: das Ergebnis gilt für den alten Ort
			if (g === gen) cache = { at: now, state };
			return state;
		} finally {
			if (g === gen) pending = null;
		}
	})();
	return pending;
}

/** Nach „Vergessen“, „Neu merken“ oder Ausschalten gilt das alte Ergebnis nicht mehr. */
export const resetStudioCheck = () => { gen++; cache = { at: 0, state: 'unknown' }; pending = null; };
