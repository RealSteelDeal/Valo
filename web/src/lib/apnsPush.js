import { pb } from './pb.js';
import { isNative, systemPlugin, awaitable } from './platform.js';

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
	mod ||= awaitable((await import('@capacitor/push-notifications')).PushNotifications);
	return mod;
}

/** Schlüssel dieses Geräts (Base64); leer in einer älteren App ohne das native Gegenstück. */
async function deviceKey() {
	try { return (await (await systemPlugin())?.pushKey())?.key || ''; } catch { return ''; }
}

/** Abo am Server löschen, wenn der Server für dieses Gerät nicht (mehr) liefert; sonst käme später etwas doppelt. */
async function unsubscribe(endpoint) {
	if (!endpoint || !pb.authStore.isValid) return;
	try { await pb.send('/api/push/unsubscribe', { method: 'POST', body: { endpoint }, requestKey: null }); } catch { /* kein Netz: Der Server beendet ein Abo ohne neue Anmeldung nach 60 Tagen selbst */ }
}

// Der Abgleich läuft je Konto einmal am Tag (und beim Einschalten): Die App ruft ihn bei jeder Änderung auf, der Server
// soll davon nichts merken, und der Plan am Gerät wartet nicht jedes Mal auf das Netz.
let synced = '';
const stamp = () => `${pb.authStore.record?.id || ''}|${new Date().toDateString()}`;
/** Den nächsten Abgleich erzwingen (Abmelden, Tests). */
export function forgetSync() { synced = ''; }

async function register(token) {
	try {
		const key = await deviceKey();
		if (!key || !pb.authStore.isValid) return;
		const r = await pb.send('/api/push/apns', { method: 'POST', body: { token, key }, requestKey: null });
		setEndpoint(r?.endpoint || '');
		synced = stamp();
	} catch (e) {
		// Einwilligung fehlt (403) oder der Schlüssel von Apple ist am Server entfernt (409): Der Server liefert nicht,
		// also wieder am Gerät planen und ein älteres Abo dort löschen. Kein Netz, zu viele Anfragen oder ein Fehler
		// des Servers sagen darüber nichts: Der Stand bleibt, der nächste Start versucht es noch einmal.
		if (e?.status === 403 || e?.status === 409) {
			await unsubscribe(read());
			setEndpoint('');
		}
	}
}

const SYNC_WAIT = 5000;
let listening = null;
async function sync() {
	const p = await plugin();
	if (!p || !pb.authStore.isValid || !(await deviceKey())) return;
	let apns;
	try { ({ apns } = await pb.send('/api/push/key', { requestKey: null })); } catch { return; /* kein Netz: beim nächsten Start noch einmal */ }
	if (!apns) {
		await unsubscribe(read());
		setEndpoint('');
		synced = stamp();
		return;
	}
	try {
		listening ||= p.addListener('registration', (t) => register(String(t?.value || '').toLowerCase()));
		await listening;
	} catch {
		listening = null;
		return;
	}
	try { await p.register(); } catch { /* Apple nicht erreichbar */ }
}

/**
 * Gerät am Server an- bzw. nachmelden (Start, neuer Tag, Einschalten mit `force`): nur mit eingeschalteten
 * Mitteilungen aufrufen. Die Erlaubnis ist dieselbe wie für lokale Mitteilungen. Die tägliche Anmeldung holt auch ein
 * Abo zurück, das der Server gelöscht hat. Wartet höchstens 5 s: Bei schlechtem Empfang plant die App erst einmal
 * weiter wie zuletzt, die Antwort stellt später um (`onRemoteChange`).
 */
export async function syncRemote({ force = false } = {}) {
	if (!force && synced === stamp()) return;
	let timer;
	await Promise.race([sync().catch(() => {}), new Promise((done) => { timer = setTimeout(done, SYNC_WAIT); })]);
	clearTimeout(timer);
}

/**
 * Abmelden (Ausschalten, Abmelden vom Konto, Anmeldung abgelaufen): Abo am Server löschen, solange die Anmeldung gilt,
 * bei Apple abmelden und den Schlüssel dieses Geräts verwerfen. Ein Abo, das am Server liegen bleibt (kein Netz, keine
 * Anmeldung), kann damit hier nichts Lesbares mehr zeigen; die nächste Anmeldung erzeugt einen neuen Schlüssel.
 */
export async function dropRemote() {
	await unsubscribe(read());
	const p = await plugin();
	// ohne das native Gegenstück gibt es weder Abo noch Schlüssel (und `systemPlugin()` lüde Capacitor unnötig nach)
	if (p) {
		try { await p.unregister(); } catch { /* Apple nicht erreichbar */ }
		try { await (await systemPlugin())?.dropPushKey?.(); } catch { /* ältere App: Der Schlüssel bleibt, bis die neue ihn ersetzt */ }
	}
	forgetSync();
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
