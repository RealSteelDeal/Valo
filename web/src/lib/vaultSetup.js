import { pb } from './pb.js';
import {
	available, createVault, unlockWithPassphrase, unlockWithCode, encryptField, decryptField, encField, SECRET_FIELDS, VaultError,
	vaultErrorText, formatCode, normalizeCode, toStorable, rewrapPassphrase, newRecoveryCode, passphraseStrength, validPassphrase,
	codeBlock, pickBlock, checkBlock, CODE_BLOCKS, MIN_PASSPHRASE
} from './vault.js';
import { setVaultKey, loadVaultKey, dropVaultKey, onVaultKey, pauseVault, keepOldVaultKey, oldVaultKeys, dropOldVaultKey } from './vaultKey.js';
import {
	secretValues, readyForUpload, settleSecretValues, discardSecretValues, noteVault, vaultState, emptyValue, pendingUserFields
} from './userField.js';
import { isLegacyAccount } from './legacy.js';
import {
	preparePhotoKeyChange, rewrapPhotoKeyChange, finishPhotoKeyChange, countSealedPhotos, deleteSealedPhotos, resetPhotosLine, photosIdle
} from './photos.js';
import { pendingPhotoCount, removeAllPendingPhotos } from './photoQueue.js';
import { reachedServer } from './safeSend.js';
import { checkPassword } from './accountApi.js';

// Reine Hilfen aus vault.js für die Oberfläche (Stärke, Code-Blöcke); die Seite und ihre Bausteine importieren vault.js
// nicht selbst (storageInfo.test.js).
export { passphraseStrength, validPassphrase, codeBlock, pickBlock, checkBlock, CODE_BLOCKS, MIN_PASSPHRASE };

// Verschlüsselung einrichten und entsperren (Ende-zu-Ende-Verschlüsselung Stufe 1, Schnitt F-E4, Konzept
// `docs/konzepte/freunde-e2e.md` 7.2, 7.3, 7.8). Einziger Ort außerhalb von vault.js/vaultKey.js, der Schlüssel anlegt
// (`createVault`, `unlockWith…`, `setVaultKey`; storageInfo.test.js). Alles hier nur online; der Server sieht nie die
// Passphrase, den Code oder den Schlüssel, nur `crypt` (eingepackt) und `enc_*`.
// Seit F-E5 (7.7): Passphrase ändern (mit der bisherigen Passphrase oder dem Code), neuen Code erzeugen, Schlüssel neu
// erzeugen (samt Fortschrittsfotos) und „Verschlüsselte Angaben zurücksetzen“ (mit Login-Passwort, samt Fotos).

/** Pause nach zu vielen Fehlversuchen (Musterbuch, G): nur Bedienung, die echte Bremse ist PBKDF2 (7.3). */
export const MAX_TRIES = 5;
export const PAUSE_MS = 5 * 60_000;

const TEXTS = {
	offline: 'Speichern geht nur mit Netz.',
	already: 'Die Verschlüsselung wurde inzwischen auf einem anderen Gerät eingerichtet. Bitte hier entsperren.',
	pause: 'Zu viele Versuche. In 5 Minuten noch einmal versuchen.',
	server: 'Speichern hat nicht geklappt. Es wurde nichts geändert – bitte noch einmal versuchen.',
	not_on: 'Die Verschlüsselung ist für dein Konto nicht eingerichtet.',
	changed: 'Die Verschlüsselung wurde inzwischen auf einem anderen Gerät geändert. Es wurde nichts gespeichert – bitte noch einmal versuchen.',
	locked: 'Erst auf diesem Gerät entsperren.',
	photos_gone: 'Die Fortschrittsfotos sind gelöscht, die übrigen verschlüsselten Angaben noch nicht. Mit Netz bitte noch einmal tippen.',
	photos: 'Nicht alle Fortschrittsfotos ließen sich löschen. Die übrigen verschlüsselten Angaben sind noch da – bitte noch einmal versuchen.',
	password: 'Das Passwort stimmt nicht.',
	limit: 'Zu viele Versuche – in ein paar Minuten noch einmal versuchen.',
	unsure: 'Die Antwort des Servers kam nicht an – ob es gespeichert ist, ist unklar. Mit Netz bitte noch einmal tippen, die App prüft es dann.'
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

/**
 * Ein Update ist gescheitert: Kam nur die Antwort nicht an (Abriss nach 2xx, 502 vom Proxy nach dem Speichern), sagt erst
 * der Stand am Server, ob es gespeichert ist. `landed(rec)` prüft den Zielzustand. → true (gespeichert), sonst wirft es:
 * `unsure`, wenn sich das nicht klären lässt und der Server die Anfrage nicht ausdrücklich abgewiesen hat (4xx), sonst
 * wie bisher (`offline`/`server`: nichts geändert).
 */
async function settleUpdate(uid, e, landed) {
	let rec = null;
	try {
		rec = await users().getOne(uid, { fields: 'e2e_on,crypt' });
	} catch { /* Stand nicht abrufbar */ }
	if (rec && landed(rec)) return true;
	const rejected = !reachedServer(e) && e?.status >= 400 && e.status < 500;
	if (!rec && !rejected) throw Object.assign(new VaultError('unsure'), { cause: e });
	throw asServer(e);
}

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

/**
 * Satz unter der Zeile „Verschlüsselung“ (der Stand selbst steht in der Zeile). `localNotes`: Pausengründe liegen nur auf diesem Gerät (das Feld geht
 * nie als Klartext hoch, 22. 12. 2026), auch bei Bestandskonten mit freiwilliger Verschlüsselung.
 */
export function vaultNote(status, pending = pendingUserFields(), localNotes = false) {
	if (status === 'open') return 'Auf diesem Gerät entsperrt.';
	if (status === 'locked') return 'Eingerichtet, auf diesem Gerät gesperrt.';
	if (status === 'needed') return pending ? 'Angaben zu Körper und Gesundheit sind nur auf diesem Gerät.' : '';
	return localNotes ? 'Pausengründe sind nur auf diesem Gerät.' : 'Freiwillig.';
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
		// Eigener Stand eines vorigen Versuchs, dessen Antwort abriss (Korrektur A15): wie gespeichert weiter. Die lokalen
		// Angaben bleiben „dirty“ und gehen mit dem nun abgelegten Schlüssel verschlüsselt noch einmal hoch.
		if (!sameCrypt(rec.crypt, prep.crypt)) throw new VaultError('already');
		const persistent = await setVaultKey(uid, { kid: prep.crypt.kid, key: prep.key });
		return { persistent };
	}
	let list;
	try {
		list = await readyForUpload(secretValues(rec, SECRET_FIELDS)); // coach: Strip nach Widerruf B wie beim Abgleich (F6)
	} catch (e) {
		throw asServer(e);
	}
	const body = { crypt: prep.crypt, e2e_on: true };
	for (const { field, value } of list) {
		body[field] = null;
		body[encField(field)] = emptyValue(value) ? null : await encryptField(prep.key, prep.crypt.kid, uid, field, value);
	}
	try {
		await users().update(uid, body);
	} catch (e) {
		// Antwort nicht angekommen: am Server nachsehen, ob es gespeichert ist (wie die übrigen Wege, Korrektur A15)
		await settleUpdate(uid, e, (r) => !!r.e2e_on && sameCrypt(r.crypt, prep.crypt));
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

// Ein falsches Geheimnis zählt als Fehlversuch (Entsperren, Passphrase ändern, Code neu).
function countFail(e, now) {
	if (e?.code !== 'wrong_passphrase' && e?.code !== 'wrong_code') return;
	tries += 1;
	if (tries >= MAX_TRIES) {
		tries = 0;
		pausedUntil = now + PAUSE_MS;
	}
}
async function freshCrypt(uid) {
	try {
		return await users().getOne(uid, { fields: 'e2e_on,crypt' });
	} catch (e) {
		throw asServer(e);
	}
}

/**
 * Auf diesem Gerät entsperren (7.3) mit der Passphrase oder (`{ code }`) dem Wiederherstellungscode. Holt `crypt`
 * frisch vom Server; ältere Runden packt `unlockWithPassphrase` neu ein, dann geht das neue `crypt` an den Server.
 * Mit dem Code (7.7 a, G: der Code war sichtbar im Spiel) kommt zusätzlich `recover` zurück: der Schlüssel noch einmal
 * extrahierbar, nur für „Neue Passphrase festlegen“ im Speicher der Seite (`prepareCryptChange({ current: recover })`).
 */
export async function unlockVault({ passphrase, code }, now = Date.now()) {
	if (unlockPausedUntil(now)) throw new VaultError('pause');
	if (!canEncrypt()) throw new VaultError('unavailable');
	requireOnline();
	const uid = me().id;
	const rec = await freshCrypt(uid);
	noteVault(uid, rec);
	if (!rec.e2e_on) throw new VaultError('not_on');
	let res;
	try {
		res = code != null ? await unlockWithCode(rec.crypt, uid, code, { extractable: true }) : await unlockWithPassphrase(rec.crypt, uid, passphrase);
	} catch (e) {
		countFail(e, now);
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
	const persistent = await setVaultKey(uid, { kid, key: await toStorable(res.key) });
	return code != null ? { persistent, recover: { uid, server: rec.crypt, base: rec.crypt, dek: res.key } } : { persistent };
}

/**
 * Den Schlüssel für eine Änderung an `crypt` vorübergehend extrahierbar öffnen (7.7) – mit der Passphrase oder dem Code;
 * Fehlversuche zählen wie beim Entsperren. → { uid, server (crypt am Server), base (Ausgangspunkt), dek }
 */
async function openDek({ passphrase, code }, now) {
	if (unlockPausedUntil(now)) throw new VaultError('pause');
	if (!canEncrypt()) throw new VaultError('unavailable');
	requireOnline();
	const uid = me().id;
	const rec = await freshCrypt(uid);
	noteVault(uid, rec);
	if (!rec.e2e_on) throw new VaultError('not_on');
	let res;
	try {
		res = code != null
			? await unlockWithCode(rec.crypt, uid, code, { extractable: true })
			: await unlockWithPassphrase(rec.crypt, uid, String(passphrase ?? ''), { extractable: true });
	} catch (e) {
		countFail(e, now);
		throw e;
	}
	tries = 0;
	return { uid, server: rec.crypt, base: res.crypt || rec.crypt, dek: res.key };
}

/**
 * Passphrase ändern bzw. neuen Code erzeugen (7.7), noch nichts am Server. `current` = { passphrase } | { code } (wird
 * geöffnet) bzw. `recover` aus `unlockVault`. `passphrase` = neue Passphrase (sonst bleibt `wp`), `newCode` = auch `wr`
 * neu (der bisherige Code gilt danach nicht mehr). Daten und `kid` bleiben; andere Geräte bleiben entsperrt (7.4).
 * → { server, crypt, code } (`code` '' ohne neuen Code); der extrahierbare Schlüssel bleibt hier.
 */
export async function prepareCryptChange({ current, passphrase, newCode = false }, now = Date.now()) {
	if (passphrase != null && !validPassphrase(passphrase)) throw new VaultError('weak');
	const o = current?.dek ? current : await openDek(current || {}, now);
	let crypt = o.base;
	if (passphrase != null) crypt = await rewrapPassphrase(crypt, o.uid, o.dek, passphrase);
	let code = '';
	if (newCode) ({ crypt, code } = await newRecoveryCode(crypt, o.uid, o.dek));
	return { server: o.server, crypt, code };
}

// Vergleich unabhängig von der Reihenfolge der Schlüssel (der Server kann JSON anders ordnen als der Client).
const canon = (x) => (Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map((k) => [k, canon(x[k])])) : x);
const sameCrypt = (a, b) => JSON.stringify(canon(a ?? null)) === JSON.stringify(canon(b ?? null));

/**
 * Geändertes `crypt` speichern (ein Update). Hat ein anderes Gerät `crypt` inzwischen geändert (Passphrase, Code oder
 * Schlüssel), wird nichts gespeichert (`changed`, G) – sonst überschriebe dieser Stand den anderen.
 */
export async function commitCryptChange(prep) {
	requireOnline();
	const uid = me().id;
	const rec = await freshCrypt(uid);
	if (!rec.e2e_on) {
		noteVault(uid, rec);
		throw new VaultError('not_on');
	}
	// Schon gespeichert (beim ersten Versuch kam nur die Antwort nicht an): fertig, nicht „anderes Gerät“.
	const mine = (r) => !!r.e2e_on && sameCrypt(r.crypt, prep.crypt);
	if (!mine(rec)) {
		if (!sameCrypt(rec.crypt, prep.server)) {
			noteVault(uid, rec);
			throw new VaultError('changed');
		}
		try {
			await users().update(uid, { crypt: prep.crypt });
		} catch (e) {
			await settleUpdate(uid, e, mine);
		}
	}
	noteVault(uid, { e2e_on: true, crypt: prep.crypt });
}

/**
 * Schlüssel neu erzeugen (7.7 b): Passphrase und Code vergessen, dieses Gerät ist aber entsperrt. Neuer Schlüssel mit
 * neuer Passphrase und neuem Code, noch nichts am Server. → { crypt, key, code } wie `prepareSetup`.
 */
export async function prepareKeyChange(passphrase) {
	if (!canEncrypt()) throw new VaultError('unavailable');
	const rec = me();
	if (vaultState(rec) !== 'open') throw new VaultError('locked');
	return createVault({ uid: rec.id, passphrase });
}

const PHOTO_KEY = { prepare: preparePhotoKeyChange, rewrap: rewrapPhotoKeyChange, finish: finishPhotoKeyChange, idle: photosIdle };

/**
 * Schlüssel neu erzeugen, Teil 2: alle geheimen Felder mit dem alten Schlüssel entschlüsseln, mit dem lokalen Stand
 * zusammenführen und mit dem neuen verschlüsseln; vorher bekommt jedes verschlüsselte Foto den Foto-Schlüssel zusätzlich
 * für den neuen (`enc.next`). Dann **ein** Update (`crypt` mit neuer `kid` und alle `enc_*`; der Hook verlangt alle
 * Blobs mit der neuen Kennung), danach den neuen Schlüssel ablegen und bei den Fotos `next` zu `kid` machen (scheitert
 * das, übernimmt es das Umladen beim nächsten Öffnen, `promoteNext`). Andere Geräte sind danach gesperrt (7.4).
 * → { persistent, photos }
 */
export async function commitKeyChange(prep, { photos = PHOTO_KEY } = {}) {
	requireOnline();
	const uid = me().id;
	// Abgleiche der Kontofelder und Foto-Uploads halten an, bis der neue Schlüssel abgelegt ist (sonst verwürfe ein
	// Abgleich mit der alten Kennung den neuen Schlüssel bzw. ein Foto käme nur mit dem alten an).
	const release = pauseVault();
	try {
		await photos.idle?.();
		let rec;
		try {
			rec = await users().getOne(uid, { fields: ['e2e_on', 'crypt', ...SECRET_FIELDS.map(encField)].join(',') });
		} catch (e) {
			throw asServer(e);
		}
		if (!rec.e2e_on) {
			noteVault(uid, rec);
			throw new VaultError('not_on');
		}
		// „Seit …“ bleibt der Tag des Einrichtens (G); `changed` ist jetzt.
		const crypt = { ...prep.crypt, created: rec.crypt?.created || prep.crypt.created };
		// Schon gespeichert (beim ersten Versuch kam nur die Antwort nicht an): neuen Schlüssel ablegen, der Abgleich führt
		// lokal Geändertes danach zusammen.
		if (rec.crypt?.kid === crypt.kid) {
			// Auch auf diesem Weg umpacken, was ein anderes Gerät im Zwischenfenster mit der alten Kennung hochgeladen hat
			const old = await loadVaultKey(uid);
			if (old && old.kid !== crypt.kid) await rewrapOrKeep(uid, photos, { key: old.key, kid: old.kid, nextKey: prep.key, nextKid: crypt.kid });
			return await keyChanged(uid, prep, rec.crypt, null, null, photos);
		}
		const cur = await loadVaultKey(uid);
		if (!cur) throw new VaultError('locked');
		if (rec.crypt?.kid !== cur.kid) {
			noteVault(uid, rec);
			await dropVaultKey(uid, cur.kid);
			throw new VaultError('changed');
		}
		const photoKeys = { key: cur.key, kid: cur.kid, nextKey: prep.key, nextKid: crypt.kid };
		let n = 0;
		try {
			n = await photos.prepare(photoKeys);
		} catch (e) {
			throw asServer(e);
		}
		// Andere Geräte schreiben weiter (Korrektur A7): Unmittelbar vor dem Update den Stand noch einmal lesen; hat sich
		// ein `enc_*` geändert, mit dem neuen Stand neu zusammenführen (höchstens dreimal), bei anderer `kid` 'changed'.
		let list, body;
		for (let round = 0; ; round++) {
			// Klartext je Feld wie beim Einrichten (Server + lokaler Stand), nur aus den entschlüsselten Blobs.
			const plain = {};
			for (const f of SECRET_FIELDS) plain[f] = rec[encField(f)] ? await decryptField(cur.key, cur.kid, uid, f, rec[encField(f)]) : null;
			try {
				list = await readyForUpload(secretValues(plain, SECRET_FIELDS));
			} catch (e) {
				throw asServer(e);
			}
			body = { crypt };
			for (const { field, value } of list) body[encField(field)] = emptyValue(value) ? null : await encryptField(prep.key, crypt.kid, uid, field, value);
			let now;
			try {
				now = await users().getOne(uid, { fields: ['e2e_on', 'crypt', ...SECRET_FIELDS.map(encField)].join(',') });
			} catch (e) {
				throw asServer(e);
			}
			if (!now.e2e_on || now.crypt?.kid !== cur.kid) {
				noteVault(uid, now);
				if (now.e2e_on) await dropVaultKey(uid, cur.kid);
				throw new VaultError(now.e2e_on ? 'changed' : 'not_on');
			}
			if (SECRET_FIELDS.every((f) => JSON.stringify(now[encField(f)] ?? null) === JSON.stringify(rec[encField(f)] ?? null))) break;
			if (round >= 2) throw new VaultError('changed');
			rec = now;
		}
		try {
			await users().update(uid, body);
		} catch (e) {
			await settleUpdate(uid, e, (r) => !!r.e2e_on && r.crypt?.kid === crypt.kid);
		}
		// Ein Foto, das ein anderes Gerät zwischen Vorbereiten und Update noch mit der alten `kid` hochgeladen hat, wird
		// jetzt direkt auf die neue `kid` umgepackt, solange der alte Schlüssel im Speicher liegt (ein `next` nähme der
		// Server nicht mehr an, er verlangt die Kennung des Kontos).
		n += await rewrapOrKeep(uid, photos, photoKeys);
		return await keyChanged(uid, prep, crypt, list, n, photos);
	} finally {
		release();
	}
}

// Scheitert das Umpacken (kein Netz), bleibt der alte Schlüssel unter einem eigenen Eintrag liegen und
// `retryPhotoRewrap` holt es nach; sonst wären solche Fotos mit dem Überschreiben des Schlüssels endgültig unlesbar.
async function rewrapOrKeep(uid, photos, keys) {
	try {
		return (await photos.rewrap?.(keys)) || 0;
	} catch {
		await keepOldVaultKey(uid, { kid: keys.kid, key: keys.key }).catch(() => {});
		return 0;
	}
}

/**
 * Nachholen von `rewrapOrKeep` (beim Öffnen der Seiten „Verschlüsselung“ und „Fortschrittsfotos“ mit Netz): → Anzahl.
 * Der alte Schlüssel wird erst gelöscht, wenn das Umpacken einmal ohne Fehler lief oder er nicht mehr zum Konto passt.
 */
export async function retryPhotoRewrap(uid, { photos = PHOTO_KEY } = {}) {
	const olds = await oldVaultKeys(uid);
	if (!olds.length) return 0;
	const cur = await loadVaultKey(uid);
	const rec = pb.authStore.record;
	if (!cur || rec?.id !== uid) return 0; // gesperrt: später
	let n = 0;
	for (const old of olds) {
		if (rec.e2e_on && rec.crypt?.kid === cur.kid && old.kid !== cur.kid) {
			try {
				n += (await photos.rewrap({ key: old.key, kid: old.kid, nextKey: cur.key, nextKid: cur.kid })) || 0;
			} catch { continue; } // bleibt liegen
		}
		await dropOldVaultKey(uid, old.kid);
	}
	return n;
}

/** Liegt noch ein alter Schlüssel zum Umpacken? Dann ist ein Foto mit alter Kennung rettbar, nicht verloren. */
export const photoRescuePending = async (uid) => !!(uid && (await oldVaultKeys(uid)).length);

// Nach dem Update: Stand merken, Hochgeladenes als abgeglichen merken, neuen Schlüssel ablegen, bei den Fotos `next`
// zu `kid` machen (scheitert das, übernimmt es das Umladen beim nächsten Öffnen, `promoteNext`).
async function keyChanged(uid, prep, crypt, list, n, photos) {
	noteVault(uid, { e2e_on: true, crypt });
	if (list) settleSecretValues(list);
	const persistent = await setVaultKey(uid, { kid: crypt.kid, key: prep.key });
	// n = null: schon gespeichert, Anzahl unbekannt
	const done = n === 0 ? 0 : await photos.finish(crypt.kid).catch(() => 0);
	return { persistent, photos: n ?? done ?? 0 };
}

/**
 * Wie viele Fortschrittsfotos „Zurücksetzen“ löscht: verschlüsselte am Server und wartende auf diesem Gerät; null =
 * unbekannt (ohne Netz).
 */
export async function resetPhotoCount({ count = countSealedPhotos, pending = pendingPhotoCount } = {}) {
	const [server, waiting] = await Promise.all([Promise.resolve().then(count).catch(() => null), Promise.resolve().then(pending).catch(() => 0)]);
	return server === null ? null : server + (waiting || 0);
}

const LOST = ['Trainingsprofil mit Einschränkungen', 'Körperprofil', 'Körperdaten mit eigenen Messwerten', 'Notizen zu Übungen', 'Tipp-Einstellungen', 'Pausengründe'];
/** Was „Zurücksetzen“ löscht, als Aufzählung mit den Fotos (`n` = Anzahl; null = unbekannt). */
export function resetLostText(n) {
	const head = LOST.slice(0, -1).join(', ');
	if (n === null || n === undefined) return `${LOST.join(', ')} und alle verschlüsselten Fortschrittsfotos`;
	return n > 0 ? `${LOST.join(', ')} ${resetPhotosLine(n)}` : `${head} und ${LOST.at(-1)}`;
}

/**
 * „Verschlüsselte Angaben zurücksetzen“ (7.7 c, nach der zweiten Frage): Login-Passwort prüfen, verschlüsselte Fotos
 * löschen (danach ließen sie sich nie mehr öffnen; scheitert eines, bleibt das Konto, wie es ist), dann in **einem**
 * Update `e2e_on` aus, `crypt` und alle `enc_*` leer (der Hook lässt Ausschalten nur so zu). Danach auf diesem Gerät
 * Schlüssel, Angaben und wartende Fotos weg (G: „ohne diese Angaben“, sonst tauchten sie beim nächsten Einrichten wieder
 * auf bzw. gingen wartende Fotos eines Bestandskontos unverschlüsselt hoch). Ist es am Server schon zurückgesetzt (die
 * Antwort kam beim ersten Versuch nicht an, oder ein anderes Gerät war schneller), räumt es nur dieses Gerät auf.
 * Trainings, Routinen, Wochenplan und Soll bleiben. → { photos } (gelöschte Fotos)
 */
export async function resetVault(password, { verify = checkPassword, photos = deleteSealedPhotos, idle = photosIdle, queue = removeAllPendingPhotos } = {}) {
	requireOnline();
	const rec0 = me();
	const uid = rec0.id;
	const wasOn = !!rec0.e2e_on;
	try {
		await verify(rec0.email, password);
	} catch (e) {
		if (e?.status === 400 || e?.status === 401 || e?.status === 403) throw new VaultError('password');
		if (e?.status === 429) throw new VaultError('limit');
		throw asServer(e);
	}
	// Kein Foto-Upload bzw. Abgleich mehr mit dem alten Schlüssel, während gelöscht wird.
	const release = pauseVault();
	try {
		await idle?.();
		const rec = await freshCrypt(uid);
		const off = (r) => !r.e2e_on && !r.crypt;
		if (!rec.e2e_on) {
			noteVault(uid, rec);
			if (!wasOn || !off(rec)) throw new VaultError('not_on');
			await clearLocal(uid, queue);
			return { photos: 0 };
		}
		let gone;
		try {
			gone = await photos();
		} catch (e) {
			throw asServer(e);
		}
		if (gone.failed) throw new VaultError('photos');
		const body = { e2e_on: false, crypt: null };
		for (const f of SECRET_FIELDS) body[encField(f)] = null;
		try {
			await users().update(uid, body);
		} catch (e) {
			try {
				await settleUpdate(uid, e, off);
			} catch (err) {
				// Fotos sind schon gelöscht: nicht „Es wurde nichts geändert“ melden (Code-Review 23. 12. 2026, KRYPT-01)
				if (gone.deleted > 0 && err instanceof VaultError && (err.code === 'server' || err.code === 'offline')) throw Object.assign(new VaultError('photos_gone'), { cause: e });
				throw err;
			}
		}
		await clearLocal(uid, queue);
		return { photos: gone.deleted };
	} finally {
		release();
	}
}

async function clearLocal(uid, queue) {
	discardSecretValues();
	await queue().catch(() => 0);
	await dropVaultKey(uid);
	await dropOldVaultKey(uid);
	noteVault(uid, { e2e_on: false, crypt: null });
}

/** Fehler der Felder „Passphrase“ und „wiederholen“ (erst nach dem Versuch zeigen). */
export function passphraseErrors(p1, p2) {
	const first = validPassphrase(p1) ? '' : `Mindestens ${MIN_PASSPHRASE} Zeichen.`;
	return { first, second: !first && p1 !== p2 ? 'Die beiden Eingaben sind nicht gleich.' : '' };
}

/** Fehler beim Bestätigen des Codes (Häkchen, ein Block abgetippt). */
export function codeErrors({ code, block, noted, typed }) {
	const ok = checkBlock(code, block, typed);
	return {
		noted: noted ? '' : 'Bitte bestätigen, dass du den Code notiert hast.',
		block: ok ? '' : String(typed || '').trim() ? `Block ${block + 1} stimmt nicht – bitte vom notierten Code abtippen.` : `Bitte Block ${block + 1} vom notierten Code abtippen.`
	};
}

/** Code für „Kopieren“ bzw. „Als Datei sichern“ (5.3), ohne E-Mail und ohne Konto-ID. */
export function recoveryFileText(code, date = new Date()) {
	const d = `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()}`;
	return [
		'Valo – Wiederherstellungscode',
		'',
		formatCode(normalizeCode(code)),
		'',
		`Erstellt am ${d}. Damit entsperrst du deine verschlüsselten Angaben, wenn du die Passphrase vergessen hast.`,
		'Gut aufbewahren und nicht weitergeben. Ohne Passphrase und Code sind die verschlüsselten Angaben verloren – auch für den Betreiber.',
		''
	].join('\n');
}
export const RECOVERY_FILE = 'valo-wiederherstellung.txt';

/**
 * Stand für eine frisch geöffnete Seite: Schlüssel aus `tl-vault` laden und (online) `e2e_on`/`crypt` vom Server holen
 * (ein anderes Gerät kann eingerichtet haben). Danach gibt `vaultStatus()` den aktuellen Stand.
 */
export async function refreshVaultStatus() {
	const rec = pb.authStore.isValid ? pb.authStore.record : null;
	if (!rec?.id) return false;
	await loadVaultKey(rec.id);
	if (!online()) return false;
	try {
		noteVault(rec.id, await users().getOne(rec.id, { fields: 'e2e_on,crypt' }));
		await retryPhotoRewrap(rec.id).catch(() => 0);
		return true; // Stand vom Server geholt
	} catch { return false; /* offline bzw. später */ }
}

/** Meldet jede Änderung, die `vaultStatus()` betrifft (neuer bzw. vergessener Schlüssel, Kontodatensatz). */
export function onVaultChange(f) {
	const a = onVaultKey(() => f());
	const b = pb.authStore.onChange(() => f());
	return () => { a(); b(); };
}

/**
 * Grenze des Unverschlüsselten auf der Seite Verschlüsselung (L-T63, M-10): nennt jede unverschlüsselte Art
 * (Einheiten mit Puls, Schulterwert und Notiz, sonstige Aktivitäten) und steht nie hinter Info (consentText.test.js).
 */
export const VAULT_PLAIN = 'Einheiten mit Puls, Schulterwert und Notiz sowie sonstige Aktivitäten bleiben unverschlüsselt.';
