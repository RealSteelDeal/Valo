import { pb } from './pb.js';
import { encField, encryptField, decryptField } from './vault.js';
import { loadVaultKey, vaultKey, dropVaultKey, onVaultKey } from './vaultKey.js';
import { isLegacyAccount } from './legacy.js';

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

const fields = new Set();

/** Alle Felder abgleichen (App-Start, wieder online, nach dem Entsperren). */
export const syncUserFields = () => Promise.all([...fields].map((f) => f.sync()));
/** Felder mit Änderungen, die noch nicht am Server sind (auch gesperrte bzw. nur auf dem Gerät gehaltene). */
export const pendingUserFields = () => [...fields].filter((f) => f.pending()).length;
/** Namen der geheimen Felder (Test: gleich `SECRET_FIELDS` aus vault.js). */
export const secretUserFields = () => [...fields].filter((f) => f.secret).map((f) => f.field);

/**
 * Neue Konten (nicht Bestandskonto) speichern geheime Felder nur verschlüsselt, auch bevor sie die Verschlüsselung
 * eingerichtet haben: bis dahin nur auf dem Gerät (7.1 „Pflicht, aber Später“). Aus, bis die Oberfläche zum Einrichten
 * da ist (F-E4 schaltet es zusammen mit `guardNewAccounts` in backend/vault ein); sonst blieben ihre Angaben ohne
 * Ausweg nur lokal. Tests schalten es um.
 */
export const vaultPolicy = { requireNewAccounts: false };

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
function noteVault(uid, rec) {
	const cur = pb.authStore.record;
	if (!cur || cur.id !== uid || !('e2e_on' in rec)) return;
	const crypt = rec.crypt ?? null;
	if (!!cur.e2e_on === !!rec.e2e_on && JSON.stringify(cur.crypt ?? null) === JSON.stringify(crypt)) return;
	pb.authStore.save(pb.authStore.token, { ...cur, e2e_on: !!rec.e2e_on, crypt });
}

// Ein neuer Schlüssel (eingerichtet bzw. entsperrt): Wartendes verschlüsselt hochladen, Gesperrtes herunterladen.
onVaultKey((k) => {
	if (k) syncUserFields();
});

export function userField(field, fallback, normalize = (v) => v ?? fallback, { merge, secret = false } = {}) {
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
		try { localStorage.setItem(key, JSON.stringify(st)); } catch { /* voll */ }
		listeners.forEach((f) => f(value, { locked: false }));
	};
	const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	const users = () => pb.collection('users');
	let running = null;

	// Klartext am Konto (ohne Verschlüsselung): wie vor F-E3.
	async function plainSync(uid, gone) {
		// Wird während des Hochladens weiter geändert, geht die neue Fassung gleich hinterher.
		for (let round = 0; round < 5; round++) {
			const st = read();
			if (st.dirty) {
				let value = st.value;
				if (merge) {
					const rec = await users().getOne(uid, { fields: field });
					if (gone()) return;
					const server = normalize(rec[field]);
					// Ohne gespeicherten Stand (Cache einer älteren Version): nur ergänzen, nichts löschen.
					value = normalize(merge(st.base ?? normalize(fallback), st.value, server));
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
			const rec = await users().getOne(uid, { fields: field });
			if (gone()) return;
			if (!read().dirty) { const v = normalize(rec[field]); write(v, false, v); return; }
		}
	}

	// Verschlüsselt (7.1): Server-Blob holen und entschlüsseln, auf dem Klartext zusammenführen, verschlüsselt hochladen.
	async function secretSync(uid, gone) {
		for (let round = 0; round < 5; round++) {
			const st = read();
			if (!st.dirty && round > 0) return;
			const rec = await users().getOne(uid, { fields: `e2e_on,crypt,${ef}` });
			if (gone()) return;
			noteVault(uid, rec);
			if (!rec.e2e_on) {
				// Neues Konto ohne eingerichtete Verschlüsselung: nur auf dem Gerät, nie Klartext an den Server.
				if (mustEncrypt()) return;
				return plainSync(uid, gone); // zurückgesetzt (Bestandskonto): wieder Klartext wie vorher
			}
			const k = await loadVaultKey(uid);
			if (gone() || !k) return; // gesperrt: nichts hoch, nichts herunter
			if (k.kid !== rec.crypt?.kid) {
				// Schlüssel auf einem anderen Gerät neu erzeugt (7.4): dieses Gerät ist gesperrt, bis es neu entsperrt.
				await dropVaultKey(uid);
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
			const blob = await encryptField(k.key, k.kid, uid, field, value);
			if (gone()) return;
			await users().update(uid, { [ef]: blob });
			if (gone()) return;
			const now = read();
			if (same(now.value, st.value)) write(value, false, value);
			else write(merge ? normalize(merge(st.value, now.value, value)) : now.value, true, value);
		}
	}

	async function doSync() {
		if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
		const uid = pb.authStore.isValid ? pb.authStore.record?.id : null;
		if (!uid) return;
		// Nach Abmelden oder Kontowechsel nichts mehr schreiben (Daten gehören dann nicht mehr hierher).
		const gone = () => !pb.authStore.isValid || pb.authStore.record?.id !== uid;
		try {
			if (secret && mustEncrypt()) await secretSync(uid, gone);
			else await plainSync(uid, gone);
		} catch (e) {
			// Klartext abgewiesen (die Verschlüsselung wurde auf einem anderen Gerät eingerichtet): Stand holen, verschlüsselt weiter.
			if (!secret || e?.status !== 400 || gone() || mustEncrypt()) return; // sonst offline: später
			try {
				const rec = await users().getOne(uid, { fields: 'e2e_on,crypt' });
				if (gone()) return;
				noteVault(uid, rec);
				if (mustEncrypt()) await secretSync(uid, gone);
			} catch { /* später */ }
		}
	}
	const sync = () => (running ||= doSync().finally(() => (running = null)));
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
		sync,
		/** f(value, { locked }) bei jeder lokalen Änderung bzw. jedem übernommenen Serverstand. */
		on: (f) => { listeners.add(f); return () => listeners.delete(f); },
		field,
		secret
	};
	fields.add(api);
	return api;
}
