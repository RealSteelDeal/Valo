import { pb } from './pb.js';
import { uploadsHeld } from './consent.js';
import { reachedServer, transientError } from './safeSend.js';
import { newClientId, storeOrFree } from './outbox.js';
import { ACTIVITY_FIELDS } from './stats.js';

// Warteschlange der Aktivitäten außerhalb des Studios (P4-1): Speichern legt den Eintrag immer zuerst hier ab
// (localStorage, Kontodaten) und lädt hoch, sobald Netz und Anmeldung da sind. Je Eintrag ein einziges Create mit
// client_id; kam die Antwort nicht an oder ist die client_id schon vergeben, sucht der Upload den Datensatz und nimmt
// den Eintrag heraus, statt ein Duplikat anzulegen (wie `findSession` in outbox.js). Getrennt von `tl-outbox`, damit
// Einheiten-Code und Einträge älterer Stände unberührt bleiben.

export const ACTIVITY_QUEUE_KEY = 'tl-activity-outbox';
const FIELDS = ['client_id', 'started', 'duration_min', 'type', 'intensity', 'km', 'avg_hr', 'note'];
const listeners = new Set();

export function readActivityQueue() {
	try {
		const v = JSON.parse(localStorage.getItem(ACTIVITY_QUEUE_KEY));
		return Array.isArray(v) ? v.filter((x) => x && typeof x.client_id === 'string') : [];
	} catch {
		return [];
	}
}
/** `strict`: ist der Speicher voll, Fehler `code: 'full'` statt still nichts (Ablegen und Ändern, Korrektur A5). */
function write(items, uploaded = null, strict = false) {
	try {
		storeOrFree(ACTIVITY_QUEUE_KEY, JSON.stringify(items));
	} catch (e) {
		if (strict) throw e;
		return; // Upload: bleibt im alten Stand, der nächste Durchlauf findet den Datensatz über die client_id
	}
	listeners.forEach((f) => f(items, uploaded));
}
/** Änderungen der Warteschlange; `uploaded` = eben hochgeladener Server-Datensatz (sonst null). */
export const onActivityQueue = (f) => { listeners.add(f); return () => listeners.delete(f); };

// Eben hochgeladene Aktivitäten, bis der Auswertungsstand sie enthält (wie `tl-outbox-done` bei Einheiten): Sonst
// fehlte eine gerade hochgeladene Aktivität auf einer neu geöffneten Seite bis zum nächsten Abruf, offline ganz.
// Nur die Felder der Auswertung, nie die Notiz. Kontodaten (tl-*).
export const ACTIVITY_DONE_KEY = 'tl-activity-done';
const DONE_KEEP_MS = 2 * 86400000;
const DONE_MAX = 10;
const DONE_FIELDS = ACTIVITY_FIELDS.split(',');
const pickDone = (a) => Object.fromEntries(DONE_FIELDS.filter((k) => k in a).map((k) => [k, a[k]]));

export function readUploadedActivities() {
	try {
		const v = JSON.parse(localStorage.getItem(ACTIVITY_DONE_KEY));
		return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string') : [];
	} catch {
		return [];
	}
}
function writeDone(list) {
	try { localStorage.setItem(ACTIVITY_DONE_KEY, JSON.stringify(list)); } catch { /* voll */ }
}
function rememberUploaded(rec, now = Date.now()) {
	if (!rec?.id) return;
	const keep = readUploadedActivities().filter((u) => u.id !== rec.id && now - Date.parse(u.uploadedAt) < DONE_KEEP_MS);
	writeDone([...keep, { ...pickDone(rec), uploadedAt: new Date(now).toISOString() }].slice(-DONE_MAX));
}

/**
 * Hochgeladene Aktivitäten, die ein Auswertungsstand vom Zeitpunkt `statsAt` (ISO) noch nicht kennen kann:
 * hochgeladen nach dem Abruf und höchstens 2 Tage her (wie `recentUploads` in outbox.js).
 */
export function recentActivityUploads(list = [], statsAt = '', now = Date.now()) {
	const at = statsAt ? Date.parse(statsAt) : 0;
	return list.filter((u) => u?.id && u.uploadedAt && Date.parse(u.uploadedAt) > (at || 0) && now - Date.parse(u.uploadedAt) < DONE_KEEP_MS);
}

/** Gerade hochgeladene Aktivität nach Bearbeiten (fields) oder Löschen (null) am Server nachziehen. */
export function updateUploadedActivity(id, fields) {
	const list = readUploadedActivities();
	if (!list.some((u) => u.id === id)) return;
	writeDone(list.flatMap((u) => (u.id !== id ? [u] : fields ? [{ ...u, ...pickDone(fields), id, uploadedAt: u.uploadedAt }] : [])));
}

const pick = (a) => Object.fromEntries(FIELDS.filter((k) => k in a).map((k) => [k, a[k]]));

/** Neue Aktivität ablegen (Felder aus `activityFromForm`); gibt die client_id zurück, wirft `code: 'full'` (A5). */
export function enqueueActivity(fields) {
	const client_id = newClientId(fields.started);
	write([...readActivityQueue(), { ...pick(fields), client_id, user: pb.authStore.record?.id || '', error: '' }], null, true);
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
	write(items, null, true);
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
	if (uploadsHeld()) return; // ohne Einwilligung A (Freunde F6): wartet auf dem Gerät
	for (const it of readActivityQueue()) {
		// Inzwischen gelöscht (Konto gewechselt, Daten gelöscht)? Dann nicht mehr hochladen.
		if (!readActivityQueue().some((x) => x.client_id === it.client_id)) continue;
		if (it.user && it.user !== uid) continue; // Eintrag eines anderen Kontos (A12)
		let rec;
		try {
			try {
				rec = await pb.collection('activities').create({ ...pick(it), user: uid });
			} catch (e) {
				// 400 = client_id schon vergeben; reachedServer = angelegt, nur die Antwort kam nicht an.
				rec = e?.status === 400 || reachedServer(e) ? await findActivity(it.client_id) : null;
				if (!rec) throw e;
			}
		} catch (e) {
			// Netz weg, 401/408/429 oder Serverfehler (z. B. 502 beim Deploy): später alles noch einmal, ohne Fehler am
			// Eintrag (Korrektur A22, wie Outbox und Fotos)
			if (transientError(e)) return;
			// Abgewiesen (z. B. Prüfung am Server): Fehler merken und mit dem nächsten Eintrag weitermachen.
			write(readActivityQueue().map((x) => (x.client_id === it.client_id ? { ...x, error: String(e?.message || e).slice(0, 200) } : x)));
			continue;
		}
		rememberUploaded(rec);
		write(readActivityQueue().filter((x) => x.client_id !== it.client_id), rec);
	}
}

if (typeof window !== 'undefined') {
	window.addEventListener('online', () => flushActivities());
}
