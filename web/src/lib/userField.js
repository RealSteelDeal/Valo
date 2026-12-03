import { pb } from './pb.js';

// JSON-Feld am Benutzerkonto mit lokalem Cache: sofort lokal gespeichert, offline geänderte Werte
// bleiben „dirty“ und werden beim nächsten Abgleich hochgeladen (wie phase.js).
// Mit `merge(base, local, server)` wird vor dem Hochladen mit dem Serverstand zusammengeführt
// (base = zuletzt abgeglichener Stand), damit Änderungen eines anderen Geräts erhalten bleiben.

const fields = new Set();

/** Alle Felder abgleichen (App-Start, wieder online). */
export const syncUserFields = () => Promise.all([...fields].map((f) => f.sync()));
/** Felder mit Änderungen, die noch nicht am Server sind. */
export const pendingUserFields = () => [...fields].filter((f) => f.pending()).length;

export function userField(field, fallback, normalize = (v) => v ?? fallback, { merge } = {}) {
	const key = `tl-${field}`;
	const listeners = new Set();
	const read = () => {
		try {
			const st = JSON.parse(localStorage.getItem(key));
			if (st) return { value: normalize(st.value), dirty: !!st.dirty, base: st.base === undefined ? undefined : normalize(st.base) };
		} catch { /* leer */ }
		const value = normalize(pb.authStore.record?.[field]);
		return { value, dirty: false, base: value };
	};
	const write = (value, dirty, base) => {
		const st = merge && base !== undefined ? { value, dirty, base } : { value, dirty };
		try { localStorage.setItem(key, JSON.stringify(st)); } catch { /* voll */ }
		listeners.forEach((f) => f(value));
	};
	const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
	let running = null;
	async function doSync() {
		if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
		const uid = pb.authStore.isValid ? pb.authStore.record?.id : null;
		if (!uid) return;
		// Nach Abmelden oder Kontowechsel nichts mehr schreiben (Daten gehören dann nicht mehr hierher).
		const gone = () => !pb.authStore.isValid || pb.authStore.record?.id !== uid;
		try {
			// Wird während des Hochladens weiter geändert, geht die neue Fassung gleich hinterher.
			for (let round = 0; round < 5; round++) {
				const st = read();
				if (st.dirty) {
					let value = st.value;
					if (merge) {
						const rec = await pb.collection('users').getOne(uid, { fields: field });
						if (gone()) return;
						const server = normalize(rec[field]);
						// Ohne gespeicherten Stand (Cache einer älteren Version): nur ergänzen, nichts löschen.
						value = normalize(merge(st.base ?? normalize(fallback), st.value, server));
					}
					await pb.collection('users').update(uid, { [field]: value });
					if (gone()) return;
					const now = read();
					if (same(now.value, st.value)) write(value, false, value);
					// Während des Abgleichs weiter geändert: diese Änderungen auf den hochgeladenen Stand setzen.
					else write(merge ? normalize(merge(st.value, now.value, value)) : now.value, true, value);
					continue;
				}
				if (round > 0) return;
				const rec = await pb.collection('users').getOne(uid, { fields: field });
				if (gone()) return;
				if (!read().dirty) { const v = normalize(rec[field]); write(v, false, v); return; }
			}
		} catch { /* offline: später */ }
	}
	const sync = () => (running ||= doSync().finally(() => (running = null)));
	const api = {
		get: () => read().value,
		set(value) {
			const st = read(); // ein sauberer Stand ist der zuletzt abgeglichene
			write(normalize(value), true, st.dirty ? st.base : (st.base ?? st.value));
			sync();
			return read().value;
		},
		/** Noch nicht am Server (offline geändert). */
		pending: () => read().dirty,
		sync,
		on: (f) => { listeners.add(f); return () => listeners.delete(f); }
	};
	fields.add(api);
	return api;
}
