// Ende-zu-Ende-Verschlüsselung der Gesundheitsangaben, Stufe 1, Schnitt F-E1 (Konzept `docs/konzepte/freunde-e2e.md`
// Abschnitt 5 und 12): Schlüssel erzeugen, ableiten, einpacken, entpacken, Felder mit AAD ver- und entschlüsseln,
// Wiederherstellungscode (Crockford-Base32), Stärke der Passphrase, Ablage des Schlüssels am Gerät.
// Nur WebCrypto (`crypto.subtle`), keine Abhängigkeit und keine Importe: Der Unit-Test (Node) und die Browser-Prüfung
// (`tests/e2e/vault-crypto.spec.js`, Chromium) laden genau diese Datei. Aufrufer: `vaultKey.js` und `userField` (F-E3),
// die Oberfläche über `vaultSetup.js` (F-E4, gebaut). Gerätetest F-E0 entfällt vorerst (Web zuerst): In der Web-App läuft WebCrypto im sicheren
// Kontext; ob `crypto.subtle` in der iPhone-App (WKWebView unter `capacitor://localhost`) vorhanden ist, ist unbelegt
// und wird in der iOS-Phase geprüft – bis dahin meldet `available()` dort ehrlich, was die Seite sieht.
//
// Aufbau (5.1):
//   DEK  = AES-GCM 256, zufällig, je Konto, Kennung kid (8 Byte, hex)
//   KEKp = PBKDF2-HMAC-SHA256(Passphrase NFC, saltP 16 Byte, iter) → AES-GCM 256 (nur wrapKey/unwrapKey)
//   KEKr = HKDF-SHA256(Code 15 Byte, saltR 16 Byte, info "tl-recovery-v1") → AES-GCM 256
//   wp   = AES-GCM(KEKp, iv 12 Byte, AAD "tl|<uid>|dek|<kid>").wrapKey("raw", DEK)
//   wr   = AES-GCM(KEKr, iv 12 Byte, AAD "tl|<uid>|dek|<kid>").wrapKey("raw", DEK)
//   Feld = AES-GCM(DEK, iv 12 Byte zufällig je Schreiben, AAD "tl|<uid>|<feld>|1").encrypt(UTF-8 JSON)
// Alle Bytes am Datensatz als Base64url ohne Auffüllung (iv 12 Byte = 16 Zeichen).

export const VAULT_VERSION = 1;
export const ALG = 'A256GCM';
/** OWASP Password Storage Cheat Sheet: „PBKDF2-HMAC-SHA256: 600,000 iterations“; Übertragung auf die Schlüsselableitung (F). */
export const KDF_ITER = 600_000;
/** Schutz gegen einen Datensatz mit absurd vielen Runden, der das Gerät lahmlegen würde (G). */
export const KDF_ITER_MAX = 10_000_000;
/** Untergrenze für einen gelesenen Datensatz (G); eigene Datensätze schreibt die App immer mit KDF_ITER. */
export const KDF_ITER_MIN = 100_000;
export const SALT_BYTES = 16; // (F), NIST SP 800-132 nicht abrufbar
export const IV_BYTES = 12;
export const KID_BYTES = 8;
export const CODE_BYTES = 15; // 120 bit → 24 Zeichen Crockford-Base32
export const RECOVERY_INFO = 'tl-recovery-v1';
export const MIN_PASSPHRASE = 12; // (G)
export const VAULT_DB = 'tl-vault';
export const VAULT_STORE = 'keys';

/**
 * Die Kontofelder der Stufe 1 (Konzept 2) und ihre verschlüsselten Gegenstücke: die fünf aus dem Konzept und seit F-E3
 * `body_more` (weitere Körperdaten, koerper-p4.md 3.2.2; Feld `enc_body_more` seit der Migration aus F-E2), seit 22. 12. 2026
 * `break_notes` (Grund einer Pause, wochenplan-pause.md 3.5; am Server nie Klartext, `encryptedOnly`).
 */
export const SECRET_FIELDS = ['coach', 'profile', 'body_log', 'ex_notes', 'tips', 'body_more', 'break_notes'];
export const encField = (field) => `enc_${field}`;
/** Höchstgröße je verschlüsseltem Feld als JSON (Konzept 6.1, gleiche Werte wie die Migration in F-E2). */
export const ENC_LIMITS = { coach: 30_000, profile: 4_000, body_log: 1_500_000, ex_notes: 30_000, tips: 30_000, body_more: 1_500_000, break_notes: 8_000 };
export const CRYPT_LIMIT = 4_000;

const UID_RE = /^[a-z0-9]{15}$/;
const FIELD_RE = /^[a-z][a-z0-9_]{0,39}$/;
const KID_RE = /^[0-9a-f]{16}$/;
const B64U_RE = /^[A-Za-z0-9_-]+$/;

/** Fehler mit Kennung für die Oberfläche (`vaultErrorText`). */
export class VaultError extends Error {
	constructor(code, detail) {
		super(detail ? `${code}: ${detail}` : code);
		this.name = 'VaultError';
		this.code = code;
	}
}

const TEXTS = {
	unavailable: 'Verschlüsselung ist in diesem Browser nicht verfügbar.',
	wrong_passphrase: 'Passphrase stimmt nicht.',
	wrong_code: 'Code stimmt nicht.',
	bad_code: 'Der Code hat 24 Zeichen aus Ziffern und Buchstaben.',
	weak: `Die Passphrase braucht mindestens ${MIN_PASSPHRASE} Zeichen.`,
	kid: 'Auf diesem Gerät ist ein älterer Schlüssel. Bitte neu entsperren.',
	// Nächster Schritt (L-Z19): ein Fehler der App, den nur eine Meldung behebt
	corrupt: 'Die Angaben ließen sich nicht entschlüsseln. Bitte über „Fehler oder Idee melden“ Bescheid geben.',
	form: 'Die gespeicherten Angaben haben ein unbekanntes Format. Bitte über „Fehler oder Idee melden“ Bescheid geben.',
	too_large: 'Die Angaben sind zu groß zum Speichern.'
};
/** Deutscher Text zu einem Fehler aus diesem Modul (sonst der allgemeine Text). */
export const vaultErrorText = (e) => TEXTS[e?.code] || TEXTS.corrupt;

// ---------- Bytes und Base64url ----------

const enc = new TextEncoder();
const dec = new TextDecoder('utf-8', { fatal: true });

export function b64u(bytes) {
	const b = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
	let s = '';
	for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000));
	return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function fromB64u(str) {
	if (typeof str !== 'string' || !B64U_RE.test(str) || str.length % 4 === 1) throw new VaultError('form', 'base64url');
	const s = str.replace(/-/g, '+').replace(/_/g, '/');
	const bin = atob(s + '='.repeat((4 - (s.length % 4)) % 4));
	const out = new Uint8Array(bin.length);
	for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
	return out;
}

const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

// ---------- Umgebung ----------

/**
 * Gibt es WebCrypto im sicheren Kontext? In Node (Tests) ist `isSecureContext` nicht gesetzt und zählt als sicher;
 * im Browser verlangt Safari ab 15 einen sicheren Kontext (MDN browser-compat-data).
 */
export function available(g = globalThis) {
	return !!(g?.crypto?.subtle && typeof g.crypto.getRandomValues === 'function' && g.isSecureContext !== false);
}

function subtle() {
	if (!available()) throw new VaultError('unavailable');
	return globalThis.crypto.subtle;
}

export function randomBytes(n) {
	if (!available()) throw new VaultError('unavailable');
	return globalThis.crypto.getRandomValues(new Uint8Array(n));
}

export const newKid = () => hex(randomBytes(KID_BYTES));

// ---------- AAD ----------

/** AAD des eingepackten Schlüssels: bindet ihn an Konto und Kennung (G). */
export function aadDek(uid, kid) {
	if (!UID_RE.test(uid || '') || !KID_RE.test(kid || '')) throw new VaultError('form', 'aad');
	return enc.encode(`tl|${uid}|dek|${kid}`);
}

/** AAD eines Felds: Der Server kann Blobs nicht zwischen Feldern oder Konten vertauschen (G). */
export function aadField(uid, field) {
	if (!UID_RE.test(uid || '') || !FIELD_RE.test(field || '')) throw new VaultError('form', 'aad');
	return enc.encode(`tl|${uid}|${field}|1`);
}

// ---------- Passphrase ----------

const chars = (s) => [...String(s ?? '').normalize('NFC')];

/** Mindestens 12 Zeichen nach NFC (5.2); sonst unverändert, auch Leerzeichen zählen. */
export const validPassphrase = (p) => typeof p === 'string' && chars(p).length >= MIN_PASSPHRASE;

/**
 * Stärkeanzeige ohne Bibliothek (5.2, Heuristik (G)): 4 Balken plus Wort.
 * - unter 12 Zeichen: „zu kurz“ (1 Balken, nicht erlaubt)
 * - „schwach“: nur eine Zeichenklasse unter 16 Zeichen oder viele Wiederholungen (ein Zeichen viermal hintereinander
 *   bzw. weniger als ein Drittel verschiedene Zeichen); 1 Balken, erlaubt
 * - „stark“: ab 20 Zeichen oder ab 16 mit drei Klassen (4 Balken)
 * - dazwischen „gut“ ab 16 Zeichen (3), sonst „mittel“ (2)
 */
export function passphraseStrength(p) {
	const c = chars(p);
	const len = c.length;
	if (!len) return { bars: 0, word: '', ok: false };
	if (len < MIN_PASSPHRASE) return { bars: 1, word: 'zu kurz', ok: false };
	const s = c.join('');
	const classes = [/\p{Ll}/u, /\p{Lu}/u, /\p{Nd}/u, /[^\p{Ll}\p{Lu}\p{Nd}]/u].filter((re) => re.test(s)).length;
	const repeats = /(.)\1{3}/u.test(s) || new Set(c).size < len / 3;
	let bars;
	if (repeats || (classes === 1 && len < 16)) bars = 1;
	else if (len >= 20 || (len >= 16 && classes >= 3)) bars = 4;
	else if (len >= 16) bars = 3;
	else bars = 2;
	return { bars, word: ['', 'schwach', 'mittel', 'gut', 'stark'][bars], ok: true };
}

// ---------- Wiederherstellungscode (5.3) ----------

export const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_CHARS = (CODE_BYTES * 8) / 5; // 24

/** 15 Byte → 24 Zeichen Crockford-Base32 (ohne Prüfziffer, die Prüfung macht das Entpacken). */
export function encodeCode(bytes) {
	if (!(bytes instanceof Uint8Array) || bytes.length !== CODE_BYTES) throw new VaultError('bad_code');
	let bits = 0;
	let acc = 0;
	let out = '';
	for (const b of bytes) {
		acc = (acc << 8) | b;
		bits += 8;
		while (bits >= 5) {
			bits -= 5;
			out += CROCKFORD[(acc >> bits) & 31];
		}
		acc &= (1 << bits) - 1;
	}
	return out;
}

/** Anzeige: 6 Blöcke à 4 Zeichen, mit Bindestrich getrennt. */
export const formatCode = (code) => (String(code).match(/.{1,4}/g) || []).join('-');

/**
 * Eingabe tolerant lesen: Kleinbuchstaben, O → 0, I/L → 1, Leerzeichen und Bindestriche egal.
 * Ergebnis: 24 Zeichen bzw. null, wenn es kein Code sein kann.
 */
export function normalizeCode(input) {
	const s = String(input ?? '')
		.toUpperCase()
		.replace(/[\s -]+/g, '')
		.replace(/O/g, '0')
		.replace(/[IL]/g, '1');
	if (s.length !== CODE_CHARS) return null;
	for (const ch of s) if (!CROCKFORD.includes(ch)) return null;
	return s;
}

/** Code-Eingabe → 15 Byte bzw. null. */
export function parseCode(input) {
	const s = normalizeCode(input);
	if (!s) return null;
	const out = new Uint8Array(CODE_BYTES);
	let bits = 0;
	let acc = 0;
	let i = 0;
	for (const ch of s) {
		acc = (acc << 5) | CROCKFORD.indexOf(ch);
		bits += 5;
		if (bits >= 8) {
			bits -= 8;
			out[i++] = (acc >> bits) & 255;
		}
		acc &= (1 << bits) - 1;
	}
	return out;
}

export const CODE_BLOCKS = CODE_CHARS / 4; // 6
/** Block n (0–5) des Codes, für die Bestätigung „Block abtippen“ (5.3). */
export function codeBlock(code, n) {
	const s = normalizeCode(code);
	if (!s || !Number.isInteger(n) || n < 0 || n >= CODE_BLOCKS) return null;
	return s.slice(n * 4, n * 4 + 4);
}
/** Zufälliger Block zum Abtippen (G). */
export const pickBlock = (rand = () => randomBytes(1)[0] / 256) => Math.floor(rand() * CODE_BLOCKS) % CODE_BLOCKS;
/** Stimmt die Eingabe mit Block n überein? Gleiche Toleranz wie beim ganzen Code. */
export function checkBlock(code, n, input) {
	const want = codeBlock(code, n);
	const got = String(input ?? '').toUpperCase().replace(/[\s-]+/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
	return !!want && got === want;
}

export const newCodeBytes = () => randomBytes(CODE_BYTES);

// ---------- Schlüssel ----------

const AES = { name: 'AES-GCM', length: 256 };

/** Neuer Datenschlüssel, vorübergehend extrahierbar (zum Einpacken). */
export const generateDek = () => subtle().generateKey(AES, true, ['encrypt', 'decrypt']);

/** Datenschlüssel aus 32 Byte (Testvektoren, Umwandeln in eine nicht extrahierbare Kopie). */
export function importDek(raw, extractable = false) {
	if (!(raw instanceof Uint8Array) || raw.length !== 32) throw new VaultError('form', 'dek');
	return subtle().importKey('raw', raw, AES, extractable, ['encrypt', 'decrypt']);
}

/** Nicht extrahierbare Kopie für die Ablage am Gerät (5.5); die extrahierbare wird danach verworfen. */
export async function toStorable(dek) {
	if (!dek.extractable) return dek;
	const raw = new Uint8Array(await subtle().exportKey('raw', dek));
	try {
		return await importDek(raw, false);
	} finally {
		raw.fill(0);
	}
}

/** KEKp aus der Passphrase (PBKDF2-HMAC-SHA256, NFC). */
export async function passphraseKek(passphrase, salt, iter = KDF_ITER) {
	if (typeof passphrase !== 'string') throw new VaultError('weak');
	if (!Number.isInteger(iter) || iter < 1 || iter > KDF_ITER_MAX) throw new VaultError('form', 'iter');
	const base = await subtle().importKey('raw', enc.encode(passphrase.normalize('NFC')), 'PBKDF2', false, ['deriveKey']);
	return subtle().deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: iter }, base, AES, false, ['wrapKey', 'unwrapKey']);
}

/** KEKr aus dem Code (HKDF-SHA256; der Code hat 120 bit Zufall und braucht keine Streckung, G). */
export async function codeKek(codeBytes, salt) {
	if (!(codeBytes instanceof Uint8Array) || codeBytes.length !== CODE_BYTES) throw new VaultError('bad_code');
	const base = await subtle().importKey('raw', codeBytes, 'HKDF', false, ['deriveKey']);
	return subtle().deriveKey({ name: 'HKDF', hash: 'SHA-256', salt, info: enc.encode(RECOVERY_INFO) }, base, AES, false, ['wrapKey', 'unwrapKey']);
}

/** DEK einpacken → { iv, ct } (Base64url). `iv` nur für Testvektoren vorgeben. */
export async function wrapDek(dek, kek, aad, iv = randomBytes(IV_BYTES)) {
	const ct = await subtle().wrapKey('raw', dek, kek, { name: 'AES-GCM', iv, additionalData: aad });
	return { iv: b64u(iv), ct: b64u(ct) };
}

/** DEK auspacken; ein falsches Geheimnis scheitert am GCM-Tag (`OperationError`) → `failCode`. */
export async function unwrapDek(wrapped, kek, aad, { extractable = false, failCode = 'wrong_passphrase' } = {}) {
	const iv = fromB64u(wrapped?.iv);
	const ct = fromB64u(wrapped?.ct);
	if (iv.length !== IV_BYTES) throw new VaultError('form', 'iv');
	try {
		return await subtle().unwrapKey('raw', ct, kek, { name: 'AES-GCM', iv, additionalData: aad }, AES, extractable, ['encrypt', 'decrypt']);
	} catch (e) {
		if (e instanceof VaultError) throw e;
		throw new VaultError(failCode);
	}
}

// ---------- Datensatz `users.crypt` ----------

/**
 * Formprüfung von `crypt` (6.1): `{ v: 1, kid, alg, kdf: { name, hash, iter, salt }, wp: { iv, ct }, wr: { salt, iv, ct },
 * created, changed }`. Prüft nur den Aufbau, nicht den Inhalt.
 */
export function validCrypt(c) {
	try {
		if (!c || typeof c !== 'object' || c.v !== VAULT_VERSION || c.alg !== ALG || !KID_RE.test(c.kid || '')) return false;
		const k = c.kdf;
		if (!k || k.name !== 'PBKDF2' || k.hash !== 'SHA-256' || !Number.isInteger(k.iter) || k.iter < KDF_ITER_MIN || k.iter > KDF_ITER_MAX) return false;
		if (fromB64u(k.salt).length !== SALT_BYTES || fromB64u(c.wr?.salt).length !== SALT_BYTES) return false;
		for (const w of [c.wp, c.wr]) if (fromB64u(w?.iv).length !== IV_BYTES || fromB64u(w?.ct).length !== 32 + 16) return false;
		return JSON.stringify(c).length <= CRYPT_LIMIT;
	} catch {
		return false;
	}
}

function requireCrypt(c) {
	if (!validCrypt(c)) throw new VaultError('form', 'crypt');
}

function requireExtractable(dek) {
	if (!dek?.extractable) throw new VaultError('form', 'extractable');
}

/** Sind die Runden am Datensatz älter als die aktuelle Vorgabe? Dann beim Entsperren neu einpacken (G). */
export const needsRehash = (c, iter = KDF_ITER) => !!c?.kdf && c.kdf.iter < iter;

async function passphrasePart(dek, uid, kid, passphrase, { iter, salt, iv }) {
	const kek = await passphraseKek(passphrase, salt, iter);
	return { kdf: { name: 'PBKDF2', hash: 'SHA-256', iter, salt: b64u(salt) }, wp: await wrapDek(dek, kek, aadDek(uid, kid), iv) };
}

async function codePart(dek, uid, kid, codeBytes, { salt, iv }) {
	const kek = await codeKek(codeBytes, salt);
	return { salt: b64u(salt), ...(await wrapDek(dek, kek, aadDek(uid, kid), iv)) };
}

const isoNow = (now) => new Date(now ?? Date.now()).toISOString();

/**
 * Verschlüsselung einrichten (7.2 Schritt 3): neuer DEK, Passphrase und Code einpacken.
 * Ergebnis `{ crypt, key, code }`: `key` ist nicht extrahierbar (für Ablage und Verschlüsseln), `code` die Anzeige
 * (`K7M2-9QXD-…`). Für Testvektoren lassen sich `dekRaw`, `kid`, `codeBytes`, Salze und IVs vorgeben.
 */
export async function createVault({ uid, passphrase, iter = KDF_ITER, now, fixed = {} }) {
	if (!validPassphrase(passphrase)) throw new VaultError('weak');
	const kid = fixed.kid || newKid();
	const dek = fixed.dekRaw ? await importDek(fixed.dekRaw, true) : await generateDek();
	const codeBytes = fixed.codeBytes || newCodeBytes();
	const p = await passphrasePart(dek, uid, kid, passphrase, { iter, salt: fixed.saltP || randomBytes(SALT_BYTES), iv: fixed.ivP || randomBytes(IV_BYTES) });
	const wr = await codePart(dek, uid, kid, codeBytes, { salt: fixed.saltR || randomBytes(SALT_BYTES), iv: fixed.ivR || randomBytes(IV_BYTES) });
	const at = isoNow(now);
	const crypt = { v: VAULT_VERSION, kid, alg: ALG, kdf: p.kdf, wp: p.wp, wr, created: at, changed: at };
	return { crypt, key: await toStorable(dek), code: formatCode(encodeCode(codeBytes)) };
}

/**
 * Entsperren mit der Passphrase (7.3). Ergebnis `{ key, crypt }`: `key` nicht extrahierbar (bzw. mit `extractable`
 * für Passphrase ändern / Code neu), `crypt` nur gesetzt, wenn neu eingepackt wurde (ältere Runden, `needsRehash`) –
 * dann schreibt der Aufrufer es an den Server.
 */
export async function unlockWithPassphrase(crypt, uid, passphrase, { extractable = false, now, iter = KDF_ITER } = {}) {
	requireCrypt(crypt);
	const kek = await passphraseKek(String(passphrase ?? ''), fromB64u(crypt.kdf.salt), crypt.kdf.iter);
	const rehash = needsRehash(crypt, iter);
	const dek = await unwrapDek(crypt.wp, kek, aadDek(uid, crypt.kid), { extractable: extractable || rehash, failCode: 'wrong_passphrase' });
	if (!rehash) return { key: dek, crypt: null };
	const next = await rewrapPassphrase(crypt, uid, dek, passphrase, { now, iter });
	return { key: extractable ? dek : await toStorable(dek), crypt: next };
}

/** Entsperren mit dem Wiederherstellungscode (7.7 a). Danach neue Passphrase und neuer Code. */
export async function unlockWithCode(crypt, uid, code, { extractable = false } = {}) {
	requireCrypt(crypt);
	const bytes = parseCode(code);
	if (!bytes) throw new VaultError('bad_code');
	const kek = await codeKek(bytes, fromB64u(crypt.wr.salt));
	return { key: await unwrapDek(crypt.wr, kek, aadDek(uid, crypt.kid), { extractable, failCode: 'wrong_code' }), crypt: null };
}

/** Passphrase ändern (7.7): neuer Salt, `wp` neu, Daten und Code unverändert. Braucht einen extrahierbaren DEK. */
export async function rewrapPassphrase(crypt, uid, dek, passphrase, { now, iter = KDF_ITER, fixed = {} } = {}) {
	requireCrypt(crypt);
	requireExtractable(dek);
	if (!validPassphrase(passphrase)) throw new VaultError('weak');
	const p = await passphrasePart(dek, uid, crypt.kid, passphrase, { iter, salt: fixed.saltP || randomBytes(SALT_BYTES), iv: fixed.ivP || randomBytes(IV_BYTES) });
	return { ...crypt, kdf: p.kdf, wp: p.wp, changed: isoNow(now) };
}

/** Neuer Wiederherstellungscode (7.7): `wr` neu, der alte Code gilt nicht mehr. Braucht einen extrahierbaren DEK. */
export async function newRecoveryCode(crypt, uid, dek, { now, fixed = {} } = {}) {
	requireCrypt(crypt);
	requireExtractable(dek);
	const codeBytes = fixed.codeBytes || newCodeBytes();
	const wr = await codePart(dek, uid, crypt.kid, codeBytes, { salt: fixed.saltR || randomBytes(SALT_BYTES), iv: fixed.ivR || randomBytes(IV_BYTES) });
	return { crypt: { ...crypt, wr, changed: isoNow(now) }, code: formatCode(encodeCode(codeBytes)) };
}

// ---------- Felder ----------

/** Formprüfung eines Felds `enc_*` (6.1): `{ v: 1, kid, iv (16 Zeichen), ct }`; optional gegen die Kennung. */
export function validBlob(blob, kid) {
	if (!blob || typeof blob !== 'object' || blob.v !== VAULT_VERSION || !KID_RE.test(blob.kid || '')) return false;
	if (kid && blob.kid !== kid) return false;
	if (typeof blob.iv !== 'string' || blob.iv.length !== 16 || !B64U_RE.test(blob.iv)) return false;
	return typeof blob.ct === 'string' && blob.ct.length >= 22 && B64U_RE.test(blob.ct);
}

/** Passt der Blob in das Feld (Konzept 6.1)? Unbekannte Felder (Stufe 2) haben hier keine Grenze. */
export const fitsLimit = (field, blob) => !ENC_LIMITS[field] || JSON.stringify(blob).length <= ENC_LIMITS[field];

/** Wert verschlüsseln → `{ v, kid, iv, ct }`. Je Schreiben ein neuer IV; `iv` nur für Testvektoren vorgeben. */
export async function encryptField(key, kid, uid, field, value, { iv = randomBytes(IV_BYTES) } = {}) {
	if (!KID_RE.test(kid || '')) throw new VaultError('form', 'kid');
	const ct = await subtle().encrypt({ name: 'AES-GCM', iv, additionalData: aadField(uid, field) }, key, enc.encode(JSON.stringify(value ?? null)));
	const blob = { v: VAULT_VERSION, kid, iv: b64u(iv), ct: b64u(ct) };
	if (!fitsLimit(field, blob)) throw new VaultError('too_large');
	return blob;
}

/**
 * Blob entschlüsseln → Wert. Andere Kennung = `kid` (Schlüssel neu erzeugt, Gerät neu entsperren, 7.4);
 * vertauschtes Feld bzw. Konto oder veränderte Daten = `corrupt` (AAD bzw. GCM-Tag).
 */
export async function decryptField(key, kid, uid, field, blob) {
	if (!validBlob(blob)) throw new VaultError('form', 'blob');
	if (blob.kid !== kid) throw new VaultError('kid');
	let plain;
	try {
		plain = await subtle().decrypt({ name: 'AES-GCM', iv: fromB64u(blob.iv), additionalData: aadField(uid, field) }, key, fromB64u(blob.ct));
	} catch (e) {
		if (e instanceof VaultError) throw e;
		throw new VaultError('corrupt');
	}
	try {
		return JSON.parse(dec.decode(plain));
	} catch {
		throw new VaultError('corrupt', 'json');
	}
}

/**
 * Konto aus dem Datenexport (`account`, Freunde 3.8) auf dem Gerät öffnen: jedes `enc_<feld>` aus SECRET_FIELDS
 * wird entschlüsselt in `<feld>` geschrieben, `enc_*` fallen weg (auch `body_more` mit den eigenen Messwerten,
 * P4-3). Ohne `e2e_on` unverändert. Ein unlesbarer Blob wirft (der Export soll nicht still unvollständig sein).
 * Die Oberfläche „Daten exportieren“ (F4) ruft das mit dem Schlüssel aus `vaultKey.js` auf.
 */
export async function openAccount(account, { key, kid }, uid = account?.id) {
	if (!account?.e2e_on) return account;
	const out = { ...account };
	for (const field of SECRET_FIELDS) {
		const blob = account[encField(field)];
		delete out[encField(field)];
		if (blob != null && blob !== '') out[field] = await decryptField(key, kid, uid, field, blob);
	}
	return out;
}

// ---------- Ablage am Gerät (5.5) ----------

function req(r) {
	return new Promise((resolve, reject) => {
		r.onsuccess = () => resolve(r.result);
		r.onerror = () => reject(r.error);
	});
}

/** Wartezeit von `clear`, wenn eine fremde Verbindung das Löschen blockiert (G). */
export const CLEAR_WAIT_MS = 2000;

// Eine Verbindung je IndexedDB und Datenbankname für alle keyStore-Instanzen dieser Seite: Mehrere offene Verbindungen
// im selben Tab ließen `deleteDatabase` warten. Jede Verbindung schließt sich bei `versionchange` (Löschen bzw. Upgrade
// aus einem anderen Tab oder einer anderen Modul-Instanz) und bei `close` (Browser schließt sie) wird sie vergessen.
const conns = new WeakMap();

function connection(idb, name) {
	let map = conns.get(idb);
	if (!map) conns.set(idb, (map = new Map()));
	if (!map.has(name)) {
		const r = idb.open(name, 1);
		r.onupgradeneeded = () => {
			if (!r.result.objectStoreNames.contains(VAULT_STORE)) r.result.createObjectStore(VAULT_STORE);
		};
		const p = req(r).then((db) => {
			const forget = () => {
				if (map.get(name) === p) map.delete(name);
			};
			db.onversionchange = () => {
				db.close();
				forget();
			};
			db.onclose = forget;
			return db;
		});
		p.catch(() => {
			if (map.get(name) === p) map.delete(name);
		});
		map.set(name, p);
	}
	return map.get(name);
}

async function closeConnection(idb, name) {
	const p = conns.get(idb)?.get(name);
	if (!p) return;
	conns.get(idb).delete(name);
	try {
		(await p).close();
	} catch {
		/* nie geöffnet */
	}
}

/**
 * Ablage des nicht extrahierbaren DEK: IndexedDB `tl-vault`, Store `keys`, Schlüssel = uid, Wert `{ kid, key }`.
 * Rückfall (G): Fehlt IndexedDB oder lässt sich ein `CryptoKey` dort nicht ablegen (unbelegt für Safari/WKWebView),
 * hält der Schlüssel nur im Speicher und die App fragt nach jedem Kaltstart neu. `persistent` sagt, was gilt.
 * Kontodaten: Abmelden und Kontowechsel löschen die Datenbank (`clear`, Anbindung in `account.js` mit F-E3).
 */
export function keyStore({ idb = globalThis.indexedDB, name = VAULT_DB, wait = CLEAR_WAIT_MS } = {}) {
	const mem = new Map();
	let persistent = !!idb;
	// Abschluss-Handler vor dem ersten await setzen; ein `put` mit nicht ablegbarem Wert wirft sofort (DataCloneError).
	// Ist die gemerkte Verbindung inzwischen geschlossen (InvalidStateError), einmal mit einer neuen versuchen.
	const tx = async (mode, fn, retry = true) => {
		const p = connection(idb, name);
		const db = await p;
		let t;
		try {
			t = db.transaction(VAULT_STORE, mode);
		} catch (e) {
			if (!retry || e?.name !== 'InvalidStateError') throw e;
			if (conns.get(idb)?.get(name) === p) conns.get(idb).delete(name);
			return tx(mode, fn, false);
		}
		const done = new Promise((resolve, reject) => {
			t.oncomplete = () => resolve();
			t.onerror = () => reject(t.error);
			t.onabort = () => reject(t.error);
		});
		done.catch(() => {}); // wirft fn sofort, bleibt der Abschluss ungelesen
		const [result] = await Promise.all([req(fn(t.objectStore(VAULT_STORE))), done]);
		return result;
	};
	const fallback = () => {
		persistent = false;
	};
	return {
		get persistent() {
			return persistent;
		},
		async get(uid) {
			if (mem.has(uid)) return mem.get(uid);
			if (!persistent) return null;
			try {
				const v = await tx('readonly', (s) => s.get(uid));
				return v && KID_RE.test(v.kid || '') && v.key ? { kid: v.kid, key: v.key } : null;
			} catch {
				return null;
			}
		},
		async put(uid, entry) {
			// `<uid>:old` = alter Schlüssel, bis die Fotos umgepackt sind (vaultKey.js)
			if (!UID_RE.test(String(uid || '').replace(/:old[23]?$/, '')) || !KID_RE.test(entry?.kid || '') || !entry.key) throw new VaultError('form', 'entry');
			if (entry.key.extractable) throw new VaultError('form', 'extractable');
			mem.set(uid, { kid: entry.kid, key: entry.key });
			if (!persistent) return false;
			try {
				await tx('readwrite', (s) => s.put({ kid: entry.kid, key: entry.key }, uid));
				mem.delete(uid);
				return true;
			} catch {
				fallback();
				return false;
			}
		},
		async remove(uid) {
			mem.delete(uid);
			if (!persistent) return;
			try {
				await tx('readwrite', (s) => s.delete(uid));
			} catch {
				/* nichts abgelegt */
			}
		},
		/**
		 * Alles weg (Abmelden, Kontowechsel): Speicher, Inhalt des Stores und die Datenbank. Erst den Store leeren – das
		 * geht auch, solange eine fremde Verbindung offen ist –, dann löschen. Blockiert eine Verbindung, die sich nicht
		 * schließt, das Löschen länger als `wait`, endet `clear` mit `false` (die Schlüssel sind dann schon weg; das
		 * Löschen bleibt beim Browser angefordert und läuft, sobald die Verbindung zu ist). Sonst `true`.
		 */
		async clear() {
			mem.clear();
			if (!idb) return true;
			try {
				await tx('readwrite', (s) => s.clear());
			} catch {
				/* nicht zu öffnen oder nicht vorhanden */
			}
			await closeConnection(idb, name);
			return new Promise((resolve) => {
				let timer = null;
				const end = (ok) => {
					if (timer) clearTimeout(timer);
					timer = null;
					resolve(ok);
				};
				let r;
				try {
					r = idb.deleteDatabase(name);
				} catch {
					return end(false);
				}
				r.onsuccess = () => end(true);
				r.onerror = () => end(false);
				r.onblocked = () => {
					if (!timer) timer = setTimeout(() => end(false), wait);
				};
			});
		}
	};
}
