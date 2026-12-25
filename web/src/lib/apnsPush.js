import { pb } from './pb.js';
import { isNative, systemPlugin } from './platform.js';

// Mitteilungen des Servers in der iPhone-App über Apples Push-Dienst (25. 12. 2026). Ist das Gerät am Server
// angemeldet, kommen Erinnerung, Umplanen, Woche planen, Pausenende und Wochenrückblick von dort (der Server kennt auch
// Einheiten anderer Geräte und plant länger als 14 Tage); die App plant sie dann nicht mehr selbst (localNotify.js),
// sonst kämen sie doppelt. Pause, Timer, Hochladen und Wiegen bleiben immer am Gerät. Fehlt dem Server der Schlüssel
// von Apple oder der App das native Gegenstück, bleibt alles wie bisher lokal.
// Apple kann den Inhalt nicht lesen: Die App erzeugt je Gerät einen Schlüssel (im Schlüsselbund, natives Modul
// „System“), der Server verschlüsselt damit, die Erweiterung der App entschlüsselt vor der Anzeige.

/** Adresse des Abos dieses Geräts am Server (Kontodaten); gesetzt heißt angemeldet. */
export const DEVICE = 'tl-push-device';

const read = () => { try { return localStorage.getItem(DEVICE) || ''; } catch { return ''; } };

const listeners = new Set();
/** Meldet, wenn die Quelle der geplanten Mitteilungen wechselt (Server oder Gerät). */
export function onRemoteChange(fn) {
	listeners.add(fn);
	return () => listeners.delete(fn);
}
function setEndpoint(endpoint) {
	const before = read();
	try { if (endpoint) localStorage.setItem(DEVICE, endpoint); else localStorage.removeItem(DEVICE); } catch { /* voll oder gesperrt */ }
	if (!!before !== !!endpoint) for (const fn of listeners) fn();
}

/** Kommen Erinnerungen und Wochenrückblick auf diesem Gerät vom Server? */
export const remoteActive = () => isNative() && !!read();

let mod = null;
async function plugin() {
	if (globalThis.__tlPushNotifications) return globalThis.__tlPushNotifications;
	// nur wenn die App das native Gegenstück enthält (eine ältere App kennt es nicht)
	if (!isNative() || !globalThis.Capacitor.isPluginAvailable?.('PushNotifications')) return null;
	mod ||= (await import('@capacitor/push-notifications')).PushNotifications;
	return mod;
}

/** Schlüssel dieses Geräts (Base64); leer in einer älteren App ohne das native Gegenstück. */
async function deviceKey() {
	try { return (await (await systemPlugin())?.pushKey())?.key || ''; } catch { return ''; }
}

async function register(token) {
	try {
		const key = await deviceKey();
		if (!key || !pb.authStore.isValid) return;
		const r = await pb.send('/api/push/apns', { method: 'POST', body: { token, key }, requestKey: null });
		setEndpoint(r?.endpoint || '');
	} catch (e) {
		// Server lehnt ab (Einwilligung fehlt, Schlüssel von Apple entfernt): wieder am Gerät planen. Ohne Netz bleibt der Stand.
		if (e?.status >= 400) setEndpoint('');
	}
}

let listening = null;
/**
 * Gerät am Server an- bzw. nachmelden (Start, Einschalten): nur mit eingeschalteten Mitteilungen aufrufen. Die
 * Erlaubnis ist dieselbe wie für lokale Mitteilungen.
 */
export async function syncRemote() {
	const p = await plugin();
	if (!p || !pb.authStore.isValid || !(await deviceKey())) return;
	try {
		const { apns } = await pb.send('/api/push/key', { requestKey: null });
		if (!apns) return setEndpoint('');
		listening ||= p.addListener('registration', (t) => register(String(t?.value || '').toLowerCase()));
		await listening;
		await p.register();
	} catch {
		// kein Netz: beim nächsten Start noch einmal
		listening = null;
	}
}

/** Abmelden (Ausschalten, Abmelden vom Konto): Abo am Server löschen, solange die Anmeldung gilt, und bei Apple abmelden. */
export async function dropRemote() {
	const endpoint = read();
	if (endpoint && pb.authStore.isValid) {
		try { await pb.send('/api/push/unsubscribe', { method: 'POST', body: { endpoint }, requestKey: null }); } catch { /* kein Netz: Apple stellt nach dem Abmelden nicht mehr zu */ }
	}
	try { await (await plugin())?.unregister(); } catch { /* ältere App */ }
	setEndpoint('');
}

/** Antippen einer Mitteilung des Servers öffnet deren Seite (die Erweiterung legt das Ziel entschlüsselt in `url`). */
export async function onRemoteTap(open) {
	const p = await plugin();
	if (!p) return () => {};
	const sub = await p.addListener('pushNotificationActionPerformed', (e) => {
		const url = e?.notification?.data?.url;
		open(typeof url === 'string' && url.startsWith('/') ? url : '/');
	});
	return () => sub.remove();
}
