import { pb } from './pb.js';
import { uploadsHeld } from './consent.js';
import { encField, encryptField, decryptField } from './vault.js';
import { loadVaultKey, vaultKey, dropVaultKey, onVaultKey, vaultIdle } from './vaultKey.js';
import { isLegacyAccount } from './legacy.js';
import { storeQuiet } from './storage.js';

// JSON-Feld am Benutzerkonto mit lokalem Cache: sofort lokal gespeichert, offline geänderte Werte
// bleiben „dirty“ und werden beim nächsten Abgleich hochgeladen (wie phase.js).
// Mit `merge(base, local, server)` wird vor dem Hochladen mit dem Serverstand zusammengeführt
// (base = zuletzt abgeglichener Stand), damit Änderungen eines anderen Geräts erhalten bleiben.
//
// `secret` (Ende-zu-Ende-Verschlüsselung Stufe 1, Schnitt F-E3, Konzept freunde-e2e.md 7.1): Hat das Konto die
// Verschlüsselung eingerichtet (`e2e_on`), liegt der Wert am Server nur in `enc_<feld>`. Der Abgleich entschlüsselt
// herunter und verschlüsselt hoch; `merge` arbeitet weiter auf dem Klartext. Ohne entsperrten Schlüssel geht nichts hoch
// und nichts herunter, Änderungen bleiben „dirty“. Ohne lokalen Stand ist das Feld dann gesperrt: `get()` liefert den
// leeren Wert, `locked()` sagt, dass er unbekannt ist (gesperrt ≠ leer), und `set()` wirft. Ohne Verschlüsselung am
// Konto verhält sich alles wie zuvor.
//
// `encryptedOnly` (Pausengrund, 22. 12. 2026): nie Klartext am Server, auch bei Bestandskonten ohne Verschlüsselung;
// bis sie eingerichtet ist, bleibt der Wert nur auf dem Gerät (wie bei neuen Konten, `vaultPolicy.requireNewAccounts`).

const fields = new Set();
const watchers = new Set();
const changed = () => watchers.forEach((f) => f());
const SYNCED_KEY = 'tl-synced';

/**
 * Alle Felder abgleichen (App-Start, wieder online, nach dem Entsperren). `{ rerun: true }`: Läuft schon ein Abgleich,
 * folgt danach noch einer (ein neuer Schlüssel kam mitten in einen Lauf, der ihn noch nicht kannte).
 */
export const syncUserFields = ({ rerun = false } = {}) => Promise.all([...fields].map((f) => f.sync(rerun === true))).then((done) => {
	if (done.length && done.every(Boolean) && pb.authStore.isValid) {
		try { localStorage.setItem(SYNCED_KEY, new Date().toISOString()); } catch { /* voll: nur ein Zeitpunkt */ }
		changed();
	}
	return done;
});
/** Letzter Abgleich, nach dem kein Feld mehr aufs Netz wartete (ISO), sonst ''. */
export const syncedAt = () => { try { return localStorage.getItem(SYNCED_KEY) || ''; } catch { return ''; } };
/** Meldet jede lokale Änderung und jeden Abgleich irgendeines Kontofelds („Nur auf diesem Gerät“). */
export const onUserFields = (f) => { watchers.add(f); return () => watchers.delete(f); };
/** Felder mit Änderungen, die noch nicht am Server sind: [{ field, secret, localOnly }]. */
export const waitingUserFields = () => [...fields].filter((f) => f.pending() && !f.nothing()).map((f) => ({ field: f.field, secret: f.secret, localOnly: f.localOnly() }));
/** Felder mit Änderungen, die noch nicht am Server sind (auch gesperrte bzw. nur auf dem Gerät gehaltene). */
export const pendingUserFields = () => [...fields].filter((f) => f.pending() && !f.localOnly() && !f.nothing()).length;
/** Felder, die nie als Klartext hochgehen und ohne Verschlüsselung nur auf diesem Gerät liegen (`encryptedOnly`). */
export const localOnlyUserFields = () => [...fields].filter((f) => f.localOnly()).map((f) => f.field);
/** Namen der geheimen Felder (Test: gleich `SECRET_FIELDS` aus vault.js). */
export const secretUserFields = () => [...fields].filter((f) => f.secret).map((f) => f.field);

/**
 * Neue Konten (nicht Bestandskonto) speichern geheime Felder nur verschlüsselt, auch bevor sie die Verschlüsselung
 * eingerichtet haben: bis dahin nur auf dem Gerät (7.1 „Pflicht, aber Später“). An seit F-E4, zusammen mit
 * `guardNewAccounts` in backend/vault und der Seite /einstellungen/sicherheit zum Einrichten. Tests schalten es um.
 */
export const vaultPolicy = { requireNewAccounts: true };

/** `set()` auf einem gesperrten Feld: Der Serverstand ist unbekannt und darf nicht durch ein leeres Formular ersetzt werden. */
export class LockedError extends Error {
	constructor(field) {
		super('Verschlüsselte Angaben: erst auf diesem Gerät entsperren.');
		this.name = 'LockedError';
		this.code = 'locked';
		this.field = field;
	}
}

const e2eOn = (rec = pb.authStore.record) => !!rec?.e2e_on;
/** Geheime Felder dieses Kontos gehen nur verschlüsselt an den Server. */
const mustEncrypt = (rec = pb.authStore.record) => e2eOn(rec) || (vaultPolicy.requireNewAccounts && !!rec && !isLegacyAccount(rec));

/** Verschlüsselung auf diesem Gerät: 'off' (am Konto nicht eingerichtet), 'open' (entsperrt), 'locked'. */
export function vaultState(rec = pb.authStore.record) {
	if (!e2eOn(rec)) return 'off';
	const k = vaultKey(rec?.id);
	return k && k.kid === rec.crypt?.kid ? 'open' : 'locked';
}

// Stand von `e2e_on`/`crypt` am Server in den angemeldeten Datensatz übernehmen (ein anderes Gerät hat eingerichtet,
// den Schlüssel neu erzeugt oder zurückgesetzt), damit `locked()` und der nächste Abgleich davon ausgehen.
export function noteVault(uid, rec) {
	const cur = pb.authStore.record;
	if (!cur || cur.id !== uid || !('e2e_on' in rec)) return;
	const crypt = rec.crypt ?? null;
	if (!!cur.e2e_on === !!rec.e2e_on && JSON.stringify(cur.crypt ?? null) === JSON.stringify(crypt)) return;
	pb.authStore.save(pb.authStore.token, { ...cur, e2e_on: !!rec.e2e_on, crypt });
}

// Ein neuer Schlüssel (eingerichtet bzw. entsperrt): Wartendes verschlüsselt hochladen, Gesperrtes herunterladen.
onVaultKey((k) => {
	if (k) syncUserFields({ rerun: true });
});

// Ohne Inhalt wie `empty` im Hook (backend/vault): null, '', {} oder []. Ein leerer Klartext geht auch bei e2e_on durch.
export const emptyValue = (x) => x == null || x === '' || (typeof x === 'object' && Object.keys(x).length === 0);

/**
 * Einrichten (F-E4, Konzept 7.2 Schritt 3): Stand je geheimem Feld aus dem Klartext am Server (`rec`, vor dem
 * Einschalten) und dem lokalen Stand, zusammengeführt wie beim Abgleich (`merge`; ohne `merge` gewinnt eine lokale
 * Änderung, sonst der Server). Felder, deren Modul nicht geladen ist, behalten den Serverwert.
 * → [{ field, local, value }] (`local` = lokaler Stand beim Lesen, für `settleSecretValues`)
 */
export function secretValues(rec, names) {
	const byName = new Map([...fields].filter((f) => f.secret).map((f) => [f.field, f]));
	return names.map((field) => (byName.has(field) ? byName.get(field).prepare(rec) : { field, local: undefined, value: rec?.[field] ?? null, raw: true }));
}

/**
 * Datenexport (F4/F-E4): geheime Kontofelder mit einem Stand, der noch nicht am Server ist (offline geändert bzw. bei
 * einem neuen Konto ohne eingerichtete Verschlüsselung nur auf dem Gerät), zusammengeführt mit `rec` (Klartext bzw.
 * entschlüsseltes Konto aus dem Export) wie beim Abgleich. → [{ field, value }]; gesperrte Felder kennt das Gerät nicht.
 */
export function pendingSecretValues(rec) {
	return [...fields].filter((f) => f.secret && f.pending() && !f.locked()).map((f) => ({ field: f.field, value: f.prepare(rec).value }));
}

/**
 * Vor dem Einrichten bzw. Schlüsselwechsel (F-E4/F-E5): Werte aus `secretValues` wie beim Abgleich durch
 * `beforeUpload` schicken (coach: ohne Gesundheitsangaben nach einem Widerruf B, Freunde F6, Konzept 3.6). Ist der
 * Stand unbekannt (null), wirft es: dann geht nichts hoch (Review F6).
 */
export async function readyForUpload(list) {
	const byName = new Map([...fields].filter((f) => f.secret).map((f) => [f.field, f]));
	const out = [];
	for (const item of list) {
		const f = item.raw ? null : byName.get(item.field);
		if (!f?.forUpload) { out.push(item); continue; }
		const value = await f.forUpload(item.value);
		if (value == null) throw Object.assign(new Error('Stand der Einwilligung unbekannt'), { status: 0 });
		out.push({ ...item, value });
	}
	return out;
}

/** Nach dem Einrichten: hochgeladene Werte als abgeglichen merken; inzwischen lokal Geändertes bleibt „dirty“. */
export function settleSecretValues(list) {
	const byName = new Map([...fields].filter((f) => f.secret).map((f) => [f.field, f]));
	for (const item of list) if (!item.raw) byName.get(item.field)?.settle(item);
}

/**
 * Nach „Verschlüsselte Angaben zurücksetzen“ (F-E5, Konzept 7.7 c): die geheimen Felder auf diesem Gerät leeren, auch
 * noch nicht Hochgeladenes – das Konto ist danach ohne diese Angaben. Nicht geladene Module haben hier keinen Stand.
 */
export function discardSecretValues() {
	for (const f of fields) if (f.secret) f.discard();
}

const plain = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// Leer (null, '') und fehlend gelten als gleich: Formulare schreiben leere Antworten mit, das ist keine Änderung.
const blank = (v) => (v === null || v === '' ? undefined : v);
const sameJson = (a, b) => JSON.stringify(blank(a)) === JSON.stringify(blank(b));

/**
 * Drei-Wege-Zusammenführen je oberstem Schlüssel (SYNC-05, rein): Hat nur eine Seite einen Schlüssel seit `base`
 * geändert, gilt sie; haben beide ihn geändert, gewinnt dieses Gerät. So überschreibt ein Gerät mit altem Stand nicht
 * mehr das ganze Feld (z. B. das Ziel am iPhone die am iPad eingetragene Einschränkung). `deep`: Schlüssel, deren
 * Objekt eine Ebene tiefer genauso zusammengeführt wird (z. B. `plates.ex` je Übung).
 */
export function mergeKeys(base, local, server, deep = []) {
	if (!plain(local) || !plain(server)) return local;
	const b = plain(base) ? base : {};
	const out = {};
	for (const k of new Set([...Object.keys(server), ...Object.keys(local)])) {
		let v;
		if (deep.includes(k) && plain(local[k]) && plain(server[k])) v = mergeKeys(b[k], local[k], server[k]);
		// unverändert: der Server gilt; eine leere eigene Antwort bleibt stehen, wenn der Server den Schlüssel nicht hat (gleiche Form wie bisher)
		else if (sameJson(local[k], b[k])) v = server[k] === undefined && blank(local[k]) === undefined ? local[k] : server[k];
		else v = local[k];
		if (v !== undefined) out[k] = v;
	}
	return out;
}

export function userField(field, fallback, normalize = (v) => v ?? fallback, { merge, secret = false, encryptedOnly = false, beforeUpload } = {}) {
	const key = `tl-${field}`;
	const ef = encField(field);
	const listeners = new Set();
	const read = () => {
		try {
			const st = JSON.parse(localStorage.getItem(key));
			if (st) return { value: normalize(st.value), dirty: !!st.dirty, base: st.base === undefined ? undefined : normalize(st.base), locked: false };
		} catch { /* leer */ }
		const rec = pb.authStore.record;
		// Verschlüsselt und noch nichts auf diesem Gerät: Wert unbekannt, nicht leer.
		if (secret && e2eOn(rec)) return { value: normalize(undefined), dirty: false, base: undefined, locked: true };
		const value = normalize(rec?.[field]);
		return { value, dirty: false, base: value, locked: false };
	};
	const write = (value, dirty, base) => {
		const st = merge && base !== undefined ? { value, dirty, base } : { value, dirty };
		storeQuiet(key, JSON.stringify(st)); // voll: Hinweis über `onStorageFull` (SYNC-06)
		listeners.forEach((f) => f(value, { locked: false }));
		changed();
	};
	const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	const users = () => pb.collection('users');
	const encrypted = () => encryptedOnly || mustEncrypt();
	// `beforeUpload(value)` (Freunde F6, coach): Wert, der hochgeht (z. B. ohne Gesundheitsangaben nach einem Widerruf),
	// oder null = in diesem Durchgang nicht hochladen (Stand unbekannt); er bleibt dann „dirty“.
	let running = null;
	let again = false;
	// Geheimes Feld: beim Klartext-Abgleich auch `e2e_on`/`crypt` mitlesen. Der angemeldete Datensatz kann veraltet sein
	// (PWA tagelang offen, ein anderes Gerät hat eingerichtet); dann ist der Klartext am Server leer und darf weder den
	// lokalen Stand ersetzen noch von einem leeren Upload überdeckt werden.
	const plainFields = secret ? `e2e_on,crypt,${field}` : field;
	const nowEncrypted = (uid, rec) => {
		if (!secret || !rec?.e2e_on) return false;
		noteVault(uid, rec);
		return true;
	};

	// Klartext am Konto (ohne Verschlüsselung): wie vor F-E3. `hop`: aus secretSync gekommen, nicht zurückspringen.
	async function plainSync(uid, gone, hop = false) {
		// Wird während des Hochladens weiter geändert, geht die neue Fassung gleich hinterher.
		for (let round = 0; round < 5; round++) {
			const st = read();
			if (st.dirty) {
				let value = st.value;
				if (merge) {
					const rec = await users().getOne(uid, { fields: plainFields });
					if (gone()) return;
					if (nowEncrypted(uid, rec)) return hop ? undefined : secretSync(uid, gone, true);
					const server = normalize(rec[field]);
					// Ohne gespeicherten Stand (Cache einer älteren Version): nur ergänzen, nichts löschen.
					value = normalize(merge(st.base ?? normalize(fallback), st.value, server));
				} else if (secret && emptyValue(value)) {
					// Leer nimmt der Hook auch bei e2e_on an: vorher prüfen, sonst gälte das Leeren als abgeglichen.
					const rec = await users().getOne(uid, { fields: 'e2e_on,crypt' });
					if (gone()) return;
					if (nowEncrypted(uid, rec)) return hop ? undefined : secretSync(uid, gone, true);
				}
				if (beforeUpload) {
					const up = await beforeUpload(value);
					if (gone() || up == null) return;
					value = normalize(up);
				}
				await users().update(uid, { [field]: value });
				if (gone()) return;
				const now = read();
				if (same(now.value, st.value)) write(value, false, value);
				// Während des Abgleichs weiter geändert: diese Änderungen auf den hochgeladenen Stand setzen.
				else write(merge ? normalize(merge(st.value, now.value, value)) : now.value, true, value);
				continue;
			}
			if (round > 0) return;
			const rec = await users().getOne(uid, { fields: plainFields });
			if (gone()) return;
			if (nowEncrypted(uid, rec)) return hop ? undefined : secretSync(uid, gone, true);
			if (!read().dirty) { const v = normalize(rec[field]); write(v, false, v); return; }
		}
	}

	// Verschlüsselt (7.1): Server-Blob holen und entschlüsseln, auf dem Klartext zusammenführen, verschlüsselt hochladen.
	async function secretSync(uid, gone, hop = false) {
		for (let round = 0; round < 5; round++) {
			// Schlüssel neu erzeugen bzw. Zurücksetzen läuft (F-E5): danach mit dem neuen Stand weiter.
			await vaultIdle();
			if (gone()) return;
			const st = read();
			if (!st.dirty && round > 0) return;
			const rec = await users().getOne(uid, { fields: `e2e_on,crypt,${ef}` });
			if (gone()) return;
			noteVault(uid, rec);
			if (!rec.e2e_on) {
				// Neues Konto ohne eingerichtete Verschlüsselung: nur auf dem Gerät, nie Klartext an den Server.
				if (encrypted() || hop) return;
				return plainSync(uid, gone, true); // zurückgesetzt (Bestandskonto): wieder Klartext wie vorher
			}
			const k = await loadVaultKey(uid);
			if (gone() || !k) return; // gesperrt: nichts hoch, nichts herunter
			if (k.kid !== rec.crypt?.kid) {
				// Schlüssel auf einem anderen Gerät neu erzeugt (7.4): dieses Gerät ist gesperrt, bis es neu entsperrt.
				await dropVaultKey(uid, k.kid);
				return;
			}
			const serverValue = async () => (rec[ef] ? normalize(await decryptField(k.key, k.kid, uid, field, rec[ef])) : normalize(undefined));
			if (!st.dirty) {
				let v;
				try { v = await serverValue(); } catch { return; } // unlesbar: den lokalen Stand nicht ersetzen
				if (gone()) return;
				if (!read().dirty) { write(v, false, v); return; }
				continue; // inzwischen lokal geändert: in der nächsten Runde hochladen
			}
			let value = st.value;
			if (merge) {
				let server;
				try { server = await serverValue(); } catch { return; } // unlesbar: nicht überschreiben, bleibt „dirty“
				value = normalize(merge(st.base ?? normalize(fallback), st.value, server));
			}
			if (beforeUpload) {
				const up = await beforeUpload(value);
				if (gone() || up == null) return;
				value = normalize(up);
			}
			const blob = await encryptField(k.key, k.kid, uid, field, value);
			if (gone()) return;
			await users().update(uid, { [ef]: blob });
			if (gone()) return;
			const now = read();
			if (same(now.value, st.value)) write(value, false, value);
			else write(merge ? normalize(merge(st.value, now.value, value)) : now.value, true, value);
		}
	}

	// Abgleich fertig: nichts mehr offen, außer es wartet auf die Verschlüsselung (nicht eingerichtet bzw. gesperrt)
	const settled = (gone) => !gone() && (!read().dirty || (secret && encrypted() && vaultState() !== 'open'));
	// → true, wenn fertig abgeglichen, sonst falsy
	async function doSync() {
		if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
		const uid = pb.authStore.isValid ? pb.authStore.record?.id : null;
		if (!uid) return;
		// Konto ab dem Stichtag ohne Einwilligung A (Freunde F6): nichts abgleichen, Änderungen bleiben auf dem Gerät.
		if (uploadsHeld()) return;
		// Nach Abmelden oder Kontowechsel nichts mehr schreiben (Daten gehören dann nicht mehr hierher).
		const gone = () => !pb.authStore.isValid || pb.authStore.record?.id !== uid;
		try {
			if (secret && encrypted()) await secretSync(uid, gone);
			else await plainSync(uid, gone);
			return settled(gone);
		} catch (e) {
			// Klartext abgewiesen (die Verschlüsselung wurde auf einem anderen Gerät eingerichtet): Stand holen, verschlüsselt weiter.
			if (!secret || e?.status !== 400 || gone() || encrypted()) return; // sonst offline: später
			try {
				const rec = await users().getOne(uid, { fields: 'e2e_on,crypt' });
				if (gone()) return;
				noteVault(uid, rec);
				if (mustEncrypt()) await secretSync(uid, gone);
				return settled(gone);
			} catch { /* später */ }
		}
	}
	// `rerun`: Ein laufender Abgleich hat den Anlass womöglich verpasst (neuer Schlüssel): danach noch einmal.
	const sync = (rerun = false) => {
		if (running) {
			if (rerun === true) again = true;
			return running;
		}
		running = (async () => {
			let ok;
			do {
				again = false;
				ok = await doSync();
			} while (again);
			return ok;
		})().finally(() => (running = null));
		return running;
	};
	const api = {
		get: () => read().value,
		/** Wert und ob er gesperrt (unbekannt) ist. */
		state: () => {
			const st = read();
			return { value: st.value, locked: st.locked };
		},
		/** Verschlüsselt am Server und auf diesem Gerät noch nichts entschlüsselt: Wert unbekannt (≠ leer). */
		locked: () => read().locked,
		set(value) {
			const st = read(); // ein sauberer Stand ist der zuletzt abgeglichene
			if (st.locked) throw new LockedError(field);
			write(normalize(value), true, st.dirty ? st.base : (st.base ?? st.value));
			sync();
			return read().value;
		},
		/** Noch nicht am Server (offline geändert, gesperrt oder nur auf dem Gerät). */
		pending: () => read().dirty,
		/** Nur auf diesem Gerät, bis die Verschlüsselung eingerichtet ist (lädt von selbst nie hoch). */
		localOnly: () => encryptedOnly && !e2eOn() && read().dirty && !emptyValue(read().value),
		/** Leer und ohne Verschlüsselung nie am Server gewesen (Eingetragenes wieder gelöscht): weder wartend noch zu verlieren. */
		nothing: () => secret && encrypted() && !e2eOn() && emptyValue(read().value),
		sync,
		prepare(rec) {
			const st = read();
			const server = normalize(rec?.[field]);
			let value = server;
			if (st.dirty) value = merge ? normalize(merge(st.base ?? normalize(fallback), st.value, server)) : st.value;
			return { field, local: st.value, value };
		},
		/** Wert, der hochgeht (`beforeUpload`), bzw. null = Stand unbekannt; ohne `beforeUpload` nicht gesetzt. */
		forUpload: beforeUpload ? async (v) => { const up = await beforeUpload(v); return up == null ? null : normalize(up); } : undefined,
		settle({ local, value }) {
			const now = read();
			if (same(now.value, local)) write(value, false, value);
			else write(merge ? normalize(merge(local, now.value, value)) : now.value, true, value);
		},
		discard() {
			const v = normalize(undefined);
			write(v, false, v);
		},
		/** f(value, { locked }) bei jeder lokalen Änderung bzw. jedem übernommenen Serverstand. */
		on: (f) => { listeners.add(f); return () => listeners.delete(f); },
		field,
		secret
	};
	fields.add(api);
	return api;
}
