import { VAULT_VERSION, IV_BYTES, available, randomBytes, b64u, fromB64u, VaultError } from './vault.js';

// Fortschrittsfotos verschlüsselt (Paket 4, P4-7, Konzept docs/konzepte/koerper-p4.md 3.5; Grundlage freunde-e2e.md 5):
// Umschlag je Foto (G). Jedes Foto bekommt einen zufälligen Foto-Schlüssel (AES-GCM 256), mit dem `file` und `thumb`
// verschlüsselt werden (je eigener IV). Der Foto-Schlüssel wird mit dem Datenschlüssel des Kontos (DEK aus vault.js)
// eingepackt. Bei „Schlüssel neu erzeugen“ (freunde-e2e.md 7.7 b) ändert sich so nur `enc.wk` bzw. `enc.next`, nie
// eine Datei – der Server muss keinen Dateiaustausch erlauben (backend/photos).
//
//   AAD  = "tl|<uid>|photo|<client_id>|file" bzw. "|thumb" bzw. "|key" (bindet an Konto, Foto und Teil)
//   wk   = AES-GCM(DEK, iv).encrypt(Foto-Schlüssel roh, 32 Byte) → 48 Byte mit Tag (wie wrapKey; der DEK hat nur
//          encrypt/decrypt, deshalb Verschlüsseln der Rohbytes statt wrapKey)
//   enc  = { v: 1, kid, wk: { iv, ct }, iv_file, iv_thumb, next?: { kid, wk } }   (Aufbau wie vault.ValidPhotoEnc)
//   Datei = reines AES-GCM-Chiffrat ohne Präfix (application/octet-stream)
//
// Rein bis auf WebCrypto; Testvektoren in web/tests/fixtures/photo-vectors.json (nur mit node:crypto erzeugt), Go prüft
// denselben Umschlag (backend/photos). Nie in Mitteilungen, CSV, Apple Health oder externe Anfragen.

const AES = { name: 'AES-GCM', length: 256 };
const PHOTO_KEY_BYTES = 32;
const WRAP_BYTES = PHOTO_KEY_BYTES + 16;
const UID_RE = /^[a-z0-9]{15}$/;
const CID_RE = /^[0-9A-Za-z-]{1,60}$/;
const KID_RE = /^[0-9a-f]{16}$/;
/** Der Server weist Dateien mit JPEG-Kennung am Anfang als Klartext ab (backend/photos jpegStart). */
const JPEG_START = [0xff, 0xd8, 0xff];
export const PHOTO_PARTS = ['file', 'thumb'];

const te = new TextEncoder();
function subtle() {
	if (!available()) throw new VaultError('unavailable');
	return globalThis.crypto.subtle;
}
const bytesOf = (b) => (b instanceof Uint8Array ? b : new Uint8Array(b));

/** AAD eines Teils: Der Server kann Dateien, Vorschaubilder und Schlüssel nicht zwischen Fotos oder Konten tauschen. */
export function aadPhoto(uid, clientId, part) {
	if (!UID_RE.test(uid || '') || !CID_RE.test(clientId || '') || !['file', 'thumb', 'key'].includes(part)) throw new VaultError('form', 'aad');
	return te.encode(`tl|${uid}|photo|${clientId}|${part}`);
}

/** Hat der Datensatz einen Umschlag (verschlüsseltes Foto)? Leer wie im Hook: null, '', {}. */
export const sealed = (enc) => !!enc && typeof enc === 'object' && Object.keys(enc).length > 0;

const b64Len = (s) => {
	try { return fromB64u(s).length; } catch { return -1; }
};
const validWrap = (w) => !!w && typeof w === 'object' && b64Len(w.iv) === IV_BYTES && b64Len(w.ct) === WRAP_BYTES;

/** Aufbau wie vault.ValidPhotoEnc im Go-Hook; optional gegen die Kennung des Kontos. */
export function validPhotoEnc(enc, kid) {
	if (!sealed(enc) || enc.v !== VAULT_VERSION || !KID_RE.test(enc.kid || '') || !validWrap(enc.wk)) return false;
	if (kid && enc.kid !== kid) return false;
	if (b64Len(enc.iv_file) !== IV_BYTES || b64Len(enc.iv_thumb) !== IV_BYTES) return false;
	if (enc.next != null && !(KID_RE.test(enc.next.kid || '') && validWrap(enc.next.wk))) return false;
	return true;
}

/** Eingepackter Foto-Schlüssel für diese Kennung: erst `wk`, sonst `next` (nach „Schlüssel neu erzeugen“); sonst null. */
export function wrapFor(enc, kid) {
	if (!sealed(enc) || !kid) return null;
	if (enc.kid === kid) return enc.wk;
	if (enc.next?.kid === kid) return enc.next.wk;
	return null;
}

async function gcm(mode, key, iv, aad, data) {
	return new Uint8Array(await subtle()[mode]({ name: 'AES-GCM', iv, additionalData: aad }, key, data));
}

async function wrapRaw(dek, uid, clientId, raw, iv = randomBytes(IV_BYTES)) {
	return { iv: b64u(iv), ct: b64u(await gcm('encrypt', dek, iv, aadPhoto(uid, clientId, 'key'), raw)) };
}

/** Foto-Schlüssel roh auspacken; falscher Schlüssel, vertauschtes Foto bzw. Konto → `corrupt`. */
async function unwrapRaw(dek, uid, clientId, wrap) {
	let raw;
	try {
		raw = await gcm('decrypt', dek, fromB64u(wrap.iv), aadPhoto(uid, clientId, 'key'), fromB64u(wrap.ct));
	} catch (e) {
		if (e instanceof VaultError && e.code !== 'form') throw e;
		throw new VaultError('corrupt');
	}
	if (raw.length !== PHOTO_KEY_BYTES) throw new VaultError('corrupt');
	return raw;
}

const startsJpeg = (b) => JPEG_START.every((x, i) => b[i] === x);

/**
 * Foto verschlüsseln → `{ enc, file, thumb }` (Chiffrat als Uint8Array). `key`/`kid` = Datenschlüssel des Kontos
 * (vaultKey.js). `fixed` nur für Testvektoren (Foto-Schlüssel, IVs). Beginnt ein Chiffrat zufällig mit der
 * JPEG-Kennung (etwa jedes 16,7-millionste), wird mit neuen IVs neu verschlüsselt, weil der Server es sonst abweist.
 */
export async function sealPhoto({ key, kid, uid, clientId, file, thumb, fixed = null }) {
	if (!KID_RE.test(kid || '')) throw new VaultError('form', 'kid');
	for (let attempt = 0; attempt < 8; attempt++) {
		const raw = fixed?.photoKey ? new Uint8Array(fixed.photoKey) : randomBytes(PHOTO_KEY_BYTES);
		try {
			const pk = await subtle().importKey('raw', raw, AES, false, ['encrypt']);
			const ivFile = fixed?.ivFile || randomBytes(IV_BYTES);
			const ivThumb = fixed?.ivThumb || randomBytes(IV_BYTES);
			const f = await gcm('encrypt', pk, ivFile, aadPhoto(uid, clientId, 'file'), bytesOf(file));
			const t = await gcm('encrypt', pk, ivThumb, aadPhoto(uid, clientId, 'thumb'), bytesOf(thumb));
			if (!fixed && (startsJpeg(f) || startsJpeg(t))) continue;
			const wk = await wrapRaw(key, uid, clientId, raw, fixed?.ivKey);
			return { enc: { v: VAULT_VERSION, kid, wk, iv_file: b64u(ivFile), iv_thumb: b64u(ivThumb) }, file: f, thumb: t };
		} finally {
			raw.fill(0);
		}
	}
	throw new VaultError('corrupt', 'jpeg');
}

/**
 * Teil (`file` bzw. `thumb`) entschlüsseln → Uint8Array (JPEG). Kein eingepackter Schlüssel für `kid` → `kid`
 * (Gerät hat einen älteren Schlüssel); vertauschtes Foto, vertauschter Teil oder veränderte Daten → `corrupt`;
 * unbekannter Aufbau → `form`.
 */
export async function openPhoto({ key, kid, uid, clientId, enc, part, bytes }) {
	if (!PHOTO_PARTS.includes(part) || !validPhotoEnc(enc)) throw new VaultError('form', 'enc');
	const wrap = wrapFor(enc, kid);
	if (!wrap) throw new VaultError('kid');
	const raw = await unwrapRaw(key, uid, clientId, wrap);
	let pk;
	try {
		pk = await subtle().importKey('raw', raw, AES, false, ['decrypt']);
	} finally {
		raw.fill(0);
	}
	try {
		return await gcm('decrypt', pk, fromB64u(enc[`iv_${part}`]), aadPhoto(uid, clientId, part), bytesOf(bytes));
	} catch {
		throw new VaultError('corrupt');
	}
}

/**
 * „Schlüssel neu erzeugen“, vor dem Update am Konto (koerper-p4.md 3.5): Foto-Schlüssel mit dem alten DEK auspacken und
 * mit dem neuen als `next` einpacken. `kid` bleibt (der Server verlangt die Kennung des Kontos), die Dateien bleiben.
 */
export async function addNextKey({ key, kid, uid, clientId, enc, nextKey, nextKid, fixed = null }) {
	if (!KID_RE.test(nextKid || '')) throw new VaultError('form', 'kid');
	const wrap = wrapFor(enc, kid);
	if (!wrap) throw new VaultError('kid');
	const raw = await unwrapRaw(key, uid, clientId, wrap);
	try {
		return { ...enc, next: { kid: nextKid, wk: await wrapRaw(nextKey, uid, clientId, raw, fixed?.ivNext) } };
	} finally {
		raw.fill(0);
	}
}

/** Nach dem Update am Konto: `next` mit der neuen Kennung wird `kid`/`wk`; null, wenn nichts zu übernehmen ist. */
export function promoteNext(enc, kid) {
	if (!sealed(enc) || enc.kid === kid || enc.next?.kid !== kid) return null;
	return { v: enc.v, kid, wk: enc.next.wk, iv_file: enc.iv_file, iv_thumb: enc.iv_thumb };
}
