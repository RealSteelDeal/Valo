import { pb } from './pb.js';

// JSON-Feld am Benutzerkonto mit lokalem Cache: sofort lokal gespeichert, offline geänderte Werte
// bleiben „dirty“ und werden beim nächsten Abgleich hochgeladen (wie phase.js).

export function userField(field, fallback, normalize = (v) => v ?? fallback) {
	const key = `tl-${field}`;
	const listeners = new Set();
	const read = () => {
		try { const st = JSON.parse(localStorage.getItem(key)); if (st) return { value: normalize(st.value), dirty: !!st.dirty }; } catch { /* leer */ }
		return { value: normalize(pb.authStore.record?.[field]), dirty: false };
	};
	const write = (value, dirty) => {
		try { localStorage.setItem(key, JSON.stringify({ value, dirty })); } catch { /* voll */ }
		listeners.forEach((f) => f(value));
	};
	let running = null;
	async function doSync() {
		if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
		const uid = pb.authStore.isValid ? pb.authStore.record?.id : null;
		if (!uid) return;
		const st = read();
		try {
			if (st.dirty) {
				await pb.collection('users').update(uid, { [field]: st.value });
				if (JSON.stringify(read().value) === JSON.stringify(st.value)) write(st.value, false);
				return;
			}
			const rec = await pb.collection('users').getOne(uid, { fields: field });
			if (!read().dirty) write(normalize(rec[field]), false);
		} catch { /* offline: später */ }
	}
	const sync = () => (running ||= doSync().finally(() => (running = null)));
	return {
		get: () => read().value,
		set(value) { write(normalize(value), true); sync(); return read().value; },
		sync,
		on: (f) => { listeners.add(f); return () => listeners.delete(f); }
	};
}
