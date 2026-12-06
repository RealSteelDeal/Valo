import { pb } from './pb.js';
import {
	available, createVault, unlockWithPassphrase, unlockWithCode, encryptField, encField, SECRET_FIELDS, VaultError, vaultErrorText,
	formatCode, normalizeCode
} from './vault.js';
import { setVaultKey, loadVaultKey, onVaultKey } from './vaultKey.js';
import { secretValues, settleSecretValues, noteVault, vaultState, emptyValue, pendingUserFields } from './userField.js';
import { isLegacyAccount } from './legacy.js';

// Verschlüsselung einrichten und entsperren (Ende-zu-Ende-Verschlüsselung Stufe 1, Schnitt F-E4, Konzept
// `docs/konzepte/freunde-e2e.md` 7.2, 7.3, 7.8). Einziger Ort außerhalb von vault.js/vaultKey.js, der Schlüssel anlegt
// (`createVault`, `unlockWith…`, `setVaultKey`; storageInfo.test.js). Alles hier nur online; der Server sieht nie die
// Passphrase, den Code oder den Schlüssel, nur `crypt` (eingepackt) und `enc_*`.
// Passphrase ändern, Code neu, Schlüssel neu und Zurücksetzen (7.7) kommen mit F-E5.

/** Pause nach zu vielen Fehlversuchen (Musterbuch, G): nur Bedienung, die echte Bremse ist PBKDF2 (7.3). */
export const MAX_TRIES = 5;
export const PAUSE_MS = 5 * 60_000;

const TEXTS = {
	offline: 'Nur mit Netz.',
	already: 'Die Verschlüsselung wurde inzwischen auf einem anderen Gerät eingerichtet. Bitte hier entsperren.',
	pause: 'Zu viele Versuche. Bitte in 5 Minuten noch einmal.',
	server: 'Speichern hat nicht geklappt. Es wurde nichts geändert – bitte noch einmal versuchen.',
	not_on: 'Die Verschlüsselung ist für dein Konto nicht eingerichtet.'
};
/** Deutscher Text zu einem Fehler beim Einrichten bzw. Entsperren. */
export const setupErrorText = (e) => TEXTS[e?.code] || vaultErrorText(e);

const online = () => typeof navigator === 'undefined' || navigator.onLine !== false;
const users = () => pb.collection('users');
function me() {
	const rec = pb.authStore.isValid ? pb.authStore.record : null;
	if (!rec?.id) throw new VaultError('form', 'auth');
	return rec;
}
function requireOnline() {
	if (!online()) throw new VaultError('offline');
}
// Ein Netz- bzw. Serverfehler (kein VaultError) bekommt eine eigene Kennung, damit die Oberfläche ihn nennt.
const asServer = (e) => (e instanceof VaultError ? e : Object.assign(new VaultError(e?.status === 0 || !online() ? 'offline' : 'server'), { cause: e }));

/** Kann dieses Gerät verschlüsseln (WebCrypto im sicheren Kontext)? Ohne: Hinweis statt Einrichten (5.6). */
export const canEncrypt = () => available();

/**
 * Stand der Verschlüsselung für die Oberfläche: 'off' (Bestandskonto, freiwillig), 'needed' (neues Konto, Angaben nur
 * auf dem Gerät, bis eingerichtet), 'open' (entsperrt), 'locked' (eingerichtet, Gerät ohne Schlüssel).
 */
export function vaultStatus(rec = pb.authStore.record) {
	const st = vaultState(rec);
	if (st !== 'off') return st;
	return rec && !isLegacyAccount(rec) ? 'needed' : 'off';
}

/** Kurzfassung für die Zeile in den Einstellungen. */
export function vaultSummary(status, pending = pendingUserFields()) {
	if (status === 'open') return 'Eingerichtet · auf diesem Gerät entsperrt';
	if (status === 'locked') return 'Eingerichtet · auf diesem Gerät gesperrt';
	if (status === 'needed') return pending ? 'Noch nicht eingerichtet · Angaben nur auf diesem Gerät' : 'Noch nicht eingerichtet';
	return 'Aus · freiwillig';
}

/**
 * Schritt 1–2 (7.2): Schlüssel erzeugen und mit Passphrase und Code einpacken, noch nichts am Server.
 * → { crypt, key, code } (Code zum Anzeigen und Bestätigen; `key` nicht extrahierbar).
 */
export async function prepareSetup(passphrase) {
	if (!canEncrypt()) throw new VaultError('unavailable');
	return createVault({ uid: me().id, passphrase });
}

/**
 * Schritt 3–5 (7.2): Klartext am Server und lokale Stände zusammenführen, verschlüsseln und in **einem** Update
 * einschalten (`crypt`, `e2e_on`, `enc_*`, Klartextfelder `null`; der Hook prüft den Endzustand). Danach den Schlüssel
 * ablegen; der neue Schlüssel startet den Abgleich (userField, Fotos). Bricht es vor dem Update ab, ist am Server nichts
 * geändert. → { persistent } (false: Schlüssel gilt nur bis zum Neuladen, 5.5).
 */
export async function commitSetup(prep) {
	requireOnline();
	const rec0 = me();
	const uid = rec0.id;
	let rec;
	try {
		rec = await users().getOne(uid, { fields: ['e2e_on', 'crypt', ...SECRET_FIELDS].join(',') });
	} catch (e) {
		throw asServer(e);
	}
	if (rec.e2e_on) {
		noteVault(uid, rec);
		throw new VaultError('already');
	}
	const list = secretValues(rec, SECRET_FIELDS);
	const body = { crypt: prep.crypt, e2e_on: true };
	for (const { field, value } of list) {
		body[field] = null;
		body[encField(field)] = emptyValue(value) ? null : await encryptField(prep.key, prep.crypt.kid, uid, field, value);
	}
	try {
		await users().update(uid, body);
	} catch (e) {
		throw asServer(e);
	}
	noteVault(uid, { e2e_on: true, crypt: prep.crypt });
	settleSecretValues(list);
	const persistent = await setVaultKey(uid, { kid: prep.crypt.kid, key: prep.key });
	return { persistent };
}

// Fehlversuche je Seitenaufruf (nur Speicher, G).
let tries = 0;
let pausedUntil = 0;
/** Zeitpunkt, bis zu dem nach zu vielen Fehlversuchen gewartet wird (0 = keine Pause). */
export const unlockPausedUntil = (now = Date.now()) => (pausedUntil > now ? pausedUntil : 0);
/** Nur für Tests. */
export const resetTries = () => { tries = 0; pausedUntil = 0; };

/**
 * Auf diesem Gerät entsperren (7.3) mit der Passphrase oder (`{ code }`) dem Wiederherstellungscode. Holt `crypt`
 * frisch vom Server; ältere Runden packt `unlockWithPassphrase` neu ein, dann geht das neue `crypt` an den Server.
 */
export async function unlockVault({ passphrase, code }, now = Date.now()) {
	if (unlockPausedUntil(now)) throw new VaultError('pause');
	if (!canEncrypt()) throw new VaultError('unavailable');
	requireOnline();
	const uid = me().id;
	let rec;
	try {
		rec = await users().getOne(uid, { fields: 'e2e_on,crypt' });
	} catch (e) {
		throw asServer(e);
	}
	noteVault(uid, rec);
	if (!rec.e2e_on) throw new VaultError('not_on');
	let res;
	try {
		res = code != null ? await unlockWithCode(rec.crypt, uid, code) : await unlockWithPassphrase(rec.crypt, uid, passphrase);
	} catch (e) {
		if (e?.code === 'wrong_passphrase' || e?.code === 'wrong_code') {
			tries += 1;
			if (tries >= MAX_TRIES) {
				tries = 0;
				pausedUntil = now + PAUSE_MS;
			}
		}
		throw e;
	}
	tries = 0;
	if (res.crypt) {
		// Neu eingepackt (ältere Runden): nicht schlimm, wenn es scheitert – beim nächsten Entsperren wieder.
		try {
			await users().update(uid, { crypt: res.crypt });
			noteVault(uid, { e2e_on: true, crypt: res.crypt });
		} catch { /* später */ }
	}
	const kid = (res.crypt || rec.crypt).kid;
	const persistent = await setVaultKey(uid, { kid, key: res.key });
	return { persistent };
}

/** Code für „Kopieren“ bzw. „Als Datei sichern“ (5.3), ohne E-Mail und ohne Konto-ID. */
export function recoveryFileText(code, date = new Date()) {
	const d = `${date.getDate()}. ${date.getMonth() + 1}. ${date.getFullYear()}`;
	return [
		'Trainingslog – Wiederherstellungscode',
		'',
		formatCode(normalizeCode(code)),
		'',
		`Erstellt am ${d}. Damit entsperrst du deine verschlüsselten Angaben, wenn du die Passphrase vergessen hast.`,
		'Gut aufbewahren und nicht weitergeben. Ohne Passphrase und Code sind die verschlüsselten Angaben verloren – auch für den Betreiber.',
		''
	].join('\n');
}
export const RECOVERY_FILE = 'trainingslog-wiederherstellung.txt';

/**
 * Stand für eine frisch geöffnete Seite: Schlüssel aus `tl-vault` laden und (online) `e2e_on`/`crypt` vom Server holen
 * (ein anderes Gerät kann eingerichtet haben). Danach gibt `vaultStatus()` den aktuellen Stand.
 */
export async function refreshVaultStatus() {
	const rec = pb.authStore.isValid ? pb.authStore.record : null;
	if (!rec?.id) return;
	await loadVaultKey(rec.id);
	if (!online()) return;
	try {
		noteVault(rec.id, await users().getOne(rec.id, { fields: 'e2e_on,crypt' }));
	} catch { /* offline bzw. später */ }
}

/** Meldet jede Änderung, die `vaultStatus()` betrifft (neuer bzw. vergessener Schlüssel, Kontodatensatz). */
export function onVaultChange(f) {
	const a = onVaultKey(() => f());
	const b = pb.authStore.onChange(() => f());
	return () => { a(); b(); };
}
