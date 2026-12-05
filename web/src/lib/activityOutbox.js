import { pb } from './pb.js';
import { reachedServer } from './safeSend.js';
import { newClientId } from './outbox.js';

// Warteschlange der Aktivitäten außerhalb des Studios (P4-1): Speichern legt den Eintrag immer zuerst hier ab
// (localStorage, Kontodaten) und lädt hoch, sobald Netz und Anmeldung da sind. Je Eintrag ein einziges Create mit
// client_id; kam die Antwort nicht an oder ist die client_id schon vergeben, sucht der Upload den Datensatz und nimmt
// den Eintrag heraus, statt ein Duplikat anzulegen (wie `findSession` in outbox.js). Getrennt von `tl-outbox`, damit
// Einheiten-Code und Einträge älterer Stände unberührt bleiben.

export const ACTIVITY_QUEUE_KEY = 'tl-activity-outbox';
const FIELDS = ['client_id', 'started', 'duration_min', 'type', 'intensity', 'km', 'note'];
const listeners = new Set();

export function readActivityQueue() {
	try {
		const v = JSON.parse(localStorage.getItem(ACTIVITY_QUEUE_KEY));
		return Array.isArray(v) ? v.filter((x) => x && typeof x.client_id === 'string') : [];
	} catch {
		return [];
	}
}
function write(items, uploaded = null) {
	try { localStorage.setItem(ACTIVITY_QUEUE_KEY, JSON.stringify(items)); } catch { /* voll: bleibt im alten Stand */ }
	listeners.forEach((f) => f(items, uploaded));
}
/** Änderungen der Warteschlange; `uploaded` = eben hochgeladener Server-Datensatz (sonst null). */
export const onActivityQueue = (f) => { listeners.add(f); return () => listeners.delete(f); };

const pick = (a) => Object.fromEntries(FIELDS.filter((k) => k in a).map((k) => [k, a[k]]));

/** Neue Aktivität ablegen (Felder aus `activityFromForm`); gibt die client_id zurück. */
export function enqueueActivity(fields) {
	const client_id = newClientId(fields.started);
	write([...readActivityQueue(), { ...pick(fields), client_id, error: '' }]);
	return client_id;
}

let running = null;
let again = false;

/**
 * Wartende Aktivität ändern (fn liefert die neuen Felder) oder löschen (fn = null). Nicht während eines Uploads:
 * Der Datensatz könnte schon angelegt sein, die Änderung ginge verloren bzw. er bliebe verwaist.
 */
export function changePendingActivity(clientId, fn) {
	if (running) throw new Error('busy');
	const items = readActivityQueue();
	const i = items.findIndex((x) => x.client_id === clientId);
	if (i < 0) throw new Error('missing');
	if (fn) items[i] = { ...items[i], ...pick(fn(items[i])), client_id: clientId, error: '' };
	else items.splice(i, 1);
	write(items);
}

/** Laufender Upload (Promise) oder null. */
export const uploadingActivities = () => running;
export const pendingActivities = () => readActivityQueue().length;

/**
 * Lädt die Warteschlange hoch. Läuft schon ein Upload, gibt es dessen Promise zurück und merkt sich einen neuen
 * Durchlauf: Ein während des Uploads abgelegter Eintrag steht nicht in dessen Liste und ginge sonst erst beim nächsten
 * Anlass hoch (Speichern meldete dann „wartet“, obwohl Netz da ist).
 */
export function flushActivities() {
	if (running) {
		again = true;
		return running;
	}
	running = (async () => {
		do {
			again = false;
			await doFlush();
		} while (again);
	})().finally(() => (running = null));
	return running;
}

/** Nur hochladen, wenn etwas wartet (Seitenaufruf, Rückkehr in den Vordergrund). */
export function flushActivitiesIfWaiting() {
	return readActivityQueue().length ? flushActivities() : Promise.resolve();
}

function ownerOf() {
	try { return localStorage.getItem('tl-owner'); } catch { return null; }
}

async function findActivity(clientId) {
	const safe = clientId.replace(/[^0-9A-Za-z-]/g, '');
	try { return await pb.collection('activities').getFirstListItem(`client_id="${safe}"`); } catch { return null; }
}

async function doFlush() {
	if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
	if (!pb.authStore.isValid) return;
	const uid = pb.authStore.record?.id;
	// Gerade ein anderes Konto angemeldet, aber `claimDevice` hat die Daten des vorigen noch nicht entfernt: nichts
	// unter dem neuen Konto hochladen (die Warteschlange gehört dem Besitzer in `tl-owner`).
	const owner = ownerOf();
	if (!uid || (owner && owner !== uid)) return;
	for (const it of readActivityQueue()) {
		// Inzwischen gelöscht (Konto gewechselt, Daten gelöscht)? Dann nicht mehr hochladen.
		if (!readActivityQueue().some((x) => x.client_id === it.client_id)) continue;
		let rec = null;
		try {
			try {
				rec = await pb.collection('activities').create({ ...pick(it), user: uid });
			} catch (e) {
				// 400 = client_id schon vergeben; reachedServer = angelegt, nur die Antwort kam nicht an.
				rec = e?.status === 400 || reachedServer(e) ? await findActivity(it.client_id) : null;
				if (!rec) throw e;
			}
		} catch (e) {
			const offline = e?.status === 0 || e?.isAbort;
			if (offline) return; // Netz weg: später alles noch einmal
			// Abgewiesen (z. B. Prüfung am Server): Fehler merken und mit dem nächsten Eintrag weitermachen.
			write(readActivityQueue().map((x) => (x.client_id === it.client_id ? { ...x, error: String(e?.message || e).slice(0, 200) } : x)));
			continue;
		}
		write(readActivityQueue().filter((x) => x.client_id !== it.client_id), rec);
	}
}

if (typeof window !== 'undefined') {
	window.addEventListener('online', () => flushActivities());
}
