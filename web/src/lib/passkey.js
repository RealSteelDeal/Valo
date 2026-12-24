// Passkeys (W2, 13. 12. 2026): Anmelden mit Face ID bzw. Touch ID über WebAuthn, Server `backend/passkey`.
// Nur im Browser bzw. in der Home-Bildschirm-App; die iPhone-App (capacitor://localhost) bräuchte Associated
// Domains und bleibt beim Passwort. Der Server bekommt nur den öffentlichen Schlüssel, nie Face ID oder Fingerabdruck.
import { pb } from './pb.js';
import { isNative } from './platform.js';
import { serverReason } from './safeSend.js';

/** Kann dieses Gerät Passkeys? (ohne Prüfung, ob ein Passkey existiert) */
export const passkeySupported = (w = globalThis) =>
	!isNative() && typeof w.PublicKeyCredential === 'function' && typeof w.navigator?.credentials?.get === 'function';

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
	if (e?.status === 0 || e?.isAbort) return 'Keine Verbindung – mit Netz noch einmal versuchen.';
	if (e?.status >= 400 && e?.status < 500) return serverReason(e);
	return 'Passkey hat nicht geklappt. Mit Netz noch einmal versuchen.';
}

const creds = (w = globalThis) => w.navigator.credentials;

/** Neuen Passkey für das angemeldete Konto anlegen. */
export async function addPasskey(name = deviceName(), { client = pb, w = globalThis } = {}) {
	const begin = await client.send('/api/passkey/register/begin', { method: 'POST', body: {} });
	const c = await creds(w).create({ publicKey: creationOptions(begin.options) });
	return client.send('/api/passkey/register/finish', { method: 'POST', body: { session: begin.session, name, credential: credentialJSON(c) } });
}

/** Anmelden mit Passkey; Antwort wie die Anmeldung ({ token, record }). */
export async function passkeyAuth({ client, w = globalThis, mediation } = {}) {
	const begin = await client.send('/api/passkey/login/begin', { method: 'POST', body: {} });
	const c = await creds(w).get({ publicKey: requestOptions(begin.options), ...(mediation ? { mediation } : {}) });
	return client.send('/api/passkey/login/finish', { method: 'POST', body: { session: begin.session, credential: credentialJSON(c) } });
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
