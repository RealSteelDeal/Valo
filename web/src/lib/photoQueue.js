// Warteschlange der Fortschrittsfotos auf dem Gerät (P4-6, Konzept koerper-p4.md 3.4.1, Entscheidung 14): IndexedDB
// `tl-photos`, Store `queue`, je Foto { client_id, date, pose, file, thumb, width, height, error }. Die Bilder sind
// schon verkleinert und ohne Metadaten (photos.js); gespeichert als ArrayBuffer (G: Blobs in IndexedDB machten in
// älteren WebKit-Ständen Probleme). Kontodaten: Abmelden, Kontowechsel und Konto löschen löschen die Datenbank
// (`clearPhotoQueue` über account.js). Fotos vom Server landen nie hier (F7). Eigenes Modul ohne PocketBase, damit
// account.js es ohne den Client laden kann; die Speicherschicht ist austauschbar (`setPhotoStore`, Unit-Test).

export const PHOTO_DB = 'tl-photos';
const STORE = 'queue';
/** Höchstens so lange auf eine blockierende Verbindung eines anderen Tabs warten (G, wie CLEAR_WAIT_MS in vault.js). */
export const DROP_WAIT_MS = 2000;

const idbOf = () => {
	try { return globalThis.indexedDB ?? null; } catch { return null; }
};

/**
 * IndexedDB-Speicher. `exists()` öffnet die Datenbank nicht (sonst legte schon das Nachsehen beim App-Start auf jedem
 * Gerät eine leere `tl-photos` an); ohne `indexedDB.databases()` gilt sie als vorhanden.
 */
export function idbStore(name = PHOTO_DB, idb = idbOf()) {
	let conn = null;
	const open = () => (conn ??= new Promise((resolve, reject) => {
		if (!idb) return reject(new Error('Kein IndexedDB'));
		const r = idb.open(name, 1);
		r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'client_id' });
		r.onsuccess = () => {
			const db = r.result;
			db.onversionchange = () => { db.close(); conn = null; };
			db.onclose = () => { conn = null; };
			resolve(db);
		};
		r.onerror = () => { conn = null; reject(r.error); };
	}));
	async function run(mode, fn) {
		const db = await open();
		return new Promise((resolve, reject) => {
			let out;
			const t = db.transaction(STORE, mode);
			const req = fn(t.objectStore(STORE));
			if (req) req.onsuccess = () => (out = req.result);
			t.oncomplete = () => resolve(out);
			t.onerror = t.onabort = () => reject(t.error);
		});
	}
	return {
		async exists() {
			if (!idb) return false;
			if (conn) return true;
			if (typeof idb.databases !== 'function') return true;
			try { return (await idb.databases()).some((d) => d.name === name); } catch { return true; }
		},
		all: () => run('readonly', (s) => s.getAll()),
		get: (id) => run('readonly', (s) => s.get(id)),
		put: (item) => run('readwrite', (s) => s.put(item)),
		remove: (id) => run('readwrite', (s) => s.delete(id)),
		async drop() {
			if (!idb) return true;
			const c = conn;
			conn = null;
			if (c) (await c.catch(() => null))?.close();
			return new Promise((resolve) => {
				let timer = null;
				const done = (ok) => { clearTimeout(timer); resolve(ok); };
				const r = idb.deleteDatabase(name);
				r.onsuccess = () => done(true);
				r.onerror = () => done(false);
				// Ein anderer Tab hält die Datenbank offen und schließt sie nicht: nicht hängen bleiben.
				r.onblocked = () => { timer = setTimeout(() => done(false), DROP_WAIT_MS); };
			});
		}
	};
}

let store = null;
/** Speicherschicht tauschen (Unit-Test mit einem In-Memory-Speicher); null = wieder IndexedDB. */
export function setPhotoStore(s) { store = s; }
export const photoStore = () => (store ??= idbStore());

const listeners = new Set();
/** Änderungen der Warteschlange; `uploaded` = eben hochgeladener Server-Datensatz (sonst null). */
export const onPhotoQueue = (f) => { listeners.add(f); return () => listeners.delete(f); };
export const notifyPhotoQueue = (uploaded = null) => listeners.forEach((f) => f(uploaded));

const valid = (x) => x && typeof x.client_id === 'string' && x.file && x.thumb;

/** Wartende Fotos, neueste zuerst nach Datum; [] ohne Datenbank oder bei einem Lesefehler. */
export async function readPhotoQueue({ strict = false } = {}) {
	try {
		const s = photoStore();
		if (!(await s.exists())) return [];
		return ((await s.all()) || []).filter(valid).sort((a, b) => (a.date === b.date ? (a.client_id < b.client_id ? 1 : -1) : a.date < b.date ? 1 : -1));
	} catch (e) {
		if (strict) throw e;
		return [];
	}
}
export async function pendingPhoto(clientId) {
	try {
		const s = photoStore();
		if (!(await s.exists())) return null;
		const x = await s.get(clientId);
		return valid(x) ? x : null;
	} catch {
		return null;
	}
}
export async function putPendingPhoto(item) {
	await photoStore().put(item);
	notifyPhotoQueue();
}
export async function removePendingPhoto(clientId, uploaded = null) {
	await photoStore().remove(clientId);
	notifyPhotoQueue(uploaded);
}
/** Anzahl wartender Fotos (Abmelden fragt nach, wenn etwas wartet). */
export const pendingPhotoCount = async () => (await readPhotoQueue()).length;
/**
 * Wie `pendingPhotoCount`, aber ein Lesefehler ist „unbekannt“ (null), nicht 0 (Code-Review 23. 12. 2026, KRYPT-04):
 * Abmelden löschte sonst wartende Fotos ohne Rückfrage, wenn die Datenbank gerade nicht lesbar war.
 */
export const pendingPhotoCountOrNull = () => readPhotoQueue({ strict: true }).then((l) => l.length, () => null);

/**
 * Alle wartenden Fotos entfernen, die Datenbank bleibt („Verschlüsselte Angaben zurücksetzen“, F-E5: sie wurden unter
 * dem Versprechen der Verschlüsselung aufgenommen und gingen sonst bei einem Bestandskonto unverschlüsselt hoch). Anzahl.
 */
export async function removeAllPendingPhotos() {
	const list = await readPhotoQueue();
	for (const { client_id } of list) await photoStore().remove(client_id);
	if (list.length) notifyPhotoQueue();
	return list.length;
}

/** Ganze Warteschlange löschen (Abmelden, Kontowechsel, Konto löschen); `false`, wenn ein anderer Tab blockiert. */
export async function clearPhotoQueue() {
	const ok = await photoStore().drop().catch(() => false);
	notifyPhotoQueue();
	return ok;
}
