// Passkeys (W2, 13. 12. 2026): Anmelden mit Face ID bzw. Touch ID über WebAuthn, Server `backend/passkey`.
// Im Browser und in der Home-Bildschirm-App über `navigator.credentials`; in der iPhone-App (capacitor://localhost
// ist keine gültige Herkunft für WebAuthn) über das native Modul „Passkey“ (`PasskeyPlugin.swift`,
// AuthenticationServices), das iOS nur zulässt, wenn die Domain die App nennt (Associated Domains,
// `backend/passkey/assoc.go`). Der Server bekommt nur den öffentlichen Schlüssel, nie Face ID oder Fingerabdruck.
import { pb } from './pb.js';
import { isNative, hasPlugin } from './platform.js';
import { serverReason } from './safeSend.js';

/** Läuft die Zeremonie über das native Modul? (iPhone-App bzw. Test-Hook `__tlPasskey`) */
const viaPlugin = (w = globalThis) => !!w.__tlPasskey || isNative();

/** Kann dieses Gerät Passkeys? (ohne Prüfung, ob ein Passkey existiert) */
export const passkeySupported = (w = globalThis) =>
	viaPlugin(w) || (typeof w.PublicKeyCredential === 'function' && typeof w.navigator?.credentials?.get === 'function');

let native = null;
async function plugin(w = globalThis) {
	if (w.__tlPasskey) return w.__tlPasskey;
	if (!hasPlugin('Passkey')) return null;
	if (!native) {
		const { registerPlugin } = await import('@capacitor/core');
		native = registerPlugin('Passkey');
	}
	return native;
}

/** Server-Optionen (JSON, base64url) → Aufruf des nativen Moduls zum Anlegen (rein; bleibt base64url). */
export function nativeCreation(o) {
	const pk = o?.publicKey || o;
	return {
		rpId: pk.rp.id,
		challenge: pk.challenge,
		userId: pk.user.id,
		userName: pk.user.name,
		exclude: (pk.excludeCredentials || []).map((c) => c.id)
	};
}

/** Server-Optionen → Aufruf des nativen Moduls zum Anmelden (rein). */
export function nativeRequest(o) {
	const pk = o?.publicKey || o;
	return { rpId: pk.rpId, challenge: pk.challenge, allow: (pk.allowCredentials || []).map((c) => c.id) };
}

// Fehler des nativen Moduls tragen einen Code; der Name macht sie zu denselben Fällen wie im Browser.
const NATIVE_NAMES = { cancelled: 'NotAllowedError', exists: 'InvalidStateError', domain: 'SecurityError' };
export function nativeError(e) {
	const err = new Error(String(e?.message || ''));
	err.name = NATIVE_NAMES[e?.code] || 'UnknownError';
	return err;
}

async function deviceCreate(options, w) {
	const p = await plugin(w);
	if (!p) return credentialJSON(await creds(w).create({ publicKey: creationOptions(options) }));
	try { return (await p.create(nativeCreation(options))).credential; } catch (e) { throw nativeError(e); }
}

async function deviceGet(options, w, mediation) {
	const p = await plugin(w);
	if (!p) return credentialJSON(await creds(w).get({ publicKey: requestOptions(options), ...(mediation ? { mediation } : {}) }));
	try { return (await p.get(nativeRequest(options))).credential; } catch (e) { throw nativeError(e); }
}

const enc = (buf) => {
	const b = new Uint8Array(buf);
	let s = '';
	for (const x of b) s += String.fromCharCode(x);
	return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const dec = (str) => {
	const s = String(str).replace(/-/g, '+').replace(/_/g, '/');
	const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
	return Uint8Array.from(bin, (c) => c.charCodeAt(0)).buffer;
};
export const b64url = { enc, dec };

/** Server-Optionen (JSON, base64url) → Optionen für navigator.credentials.create (rein). */
export function creationOptions(o) {
	const pk = o?.publicKey || o;
	return {
		...pk,
		challenge: dec(pk.challenge),
		user: { ...pk.user, id: dec(pk.user.id) },
		excludeCredentials: (pk.excludeCredentials || []).map((c) => ({ ...c, id: dec(c.id) }))
	};
}

/** Server-Optionen → Optionen für navigator.credentials.get (rein). */
export function requestOptions(o) {
	const pk = o?.publicKey || o;
	return { ...pk, challenge: dec(pk.challenge), allowCredentials: (pk.allowCredentials || []).map((c) => ({ ...c, id: dec(c.id) })) };
}

/** Antwort des Geräts → JSON für den Server (wie PublicKeyCredential.toJSON, auch wo es fehlt). */
export function credentialJSON(c) {
	const r = c.response;
	const response = { clientDataJSON: enc(r.clientDataJSON) };
	if (r.attestationObject) {
		response.attestationObject = enc(r.attestationObject);
		const t = r.getTransports?.();
		if (t) response.transports = t;
	}
	if (r.authenticatorData) response.authenticatorData = enc(r.authenticatorData);
	if (r.signature) response.signature = enc(r.signature);
	if (r.userHandle) response.userHandle = enc(r.userHandle);
	return { id: c.id, rawId: enc(c.rawId), type: c.type, response, clientExtensionResults: c.getClientExtensionResults?.() || {} };
}

/** Vorschlag für den Namen: Gerät aus dem User-Agent, ohne Versionsnummern. */
export function deviceName(ua = globalThis.navigator?.userAgent || '') {
	if (/iPhone/.test(ua)) return 'iPhone';
	if (/iPad/.test(ua)) return 'iPad';
	if (/Macintosh/.test(ua)) return 'Mac';
	if (/Android/.test(ua)) return 'Android';
	if (/Windows/.test(ua)) return 'Windows';
	return 'Gerät';
}

/** Abgebrochen (Face ID abgelehnt, Dialog geschlossen) ist kein Fehler, den man anzeigen muss. */
export const cancelled = (e) => e?.name === 'NotAllowedError' || e?.name === 'AbortError';

/** Fehlertext nach Grund (deutsche Texte der eigenen Route über `serverReason`, nie die englischen von PocketBase). */
export function passkeyError(e) {
	if (cancelled(e)) return '';
	if (e?.name === 'InvalidStateError') return 'Auf diesem Gerät gibt es schon einen Passkey für dein Konto.';
	if (e?.name === 'SecurityError') return 'Passkeys sind für diese App noch nicht eingerichtet. Die Anmeldung mit Passwort geht weiter.';
	if (e?.status === 0 || e?.isAbort) return 'Keine Verbindung – mit Netz noch einmal versuchen.';
	if (e?.status >= 400 && e?.status < 500) return serverReason(e);
	return 'Passkey hat nicht geklappt. Mit Netz noch einmal versuchen.';
}

const creds = (w = globalThis) => w.navigator.credentials;

/** Neuen Passkey für das angemeldete Konto anlegen. */
export async function addPasskey(name = deviceName(), { client = pb, w = globalThis } = {}) {
	const begin = await client.send('/api/passkey/register/begin', { method: 'POST', body: {} });
	const credential = await deviceCreate(begin.options, w);
	return client.send('/api/passkey/register/finish', { method: 'POST', body: { session: begin.session, name, credential } });
}

/** Anmelden mit Passkey; Antwort wie die Anmeldung ({ token, record }). */
export async function passkeyAuth({ client, w = globalThis, mediation } = {}) {
	const begin = await client.send('/api/passkey/login/begin', { method: 'POST', body: {} });
	const credential = await deviceGet(begin.options, w, mediation);
	return client.send('/api/passkey/login/finish', { method: 'POST', body: { session: begin.session, credential } });
}

export const listPasskeys = (client = pb) =>
	client.collection('passkeys').getFullList({ sort: '-created', fields: 'id,name,last_used,created' });
export const removePasskey = (id, client = pb) => client.collection('passkeys').delete(id);

const day = (s) => {
	const [y, m, d] = String(s || '').slice(0, 10).split('-').map(Number);
	return y ? `${d}.${m}.${y}` : '';
};

/** Zeilen für die Einstellungen: Name und „Zuletzt benutzt …“ bzw. „Angelegt …“ (rein). */
export function passkeyRows(list) {
	return (list || []).map((p) => ({
		id: p.id,
		title: p.name || 'Passkey',
		sub: p.last_used ? `Zuletzt benutzt am ${day(p.last_used)}` : `Angelegt am ${day(p.created)}, noch nicht benutzt`
	}));
}
