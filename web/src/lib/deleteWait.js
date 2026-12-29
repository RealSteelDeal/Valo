import { pb } from './pb.js';
import { reachedServer, transientError } from './safeSend.js';
import { updateUploaded, deletePending, enqueue, readOutbox } from './outbox.js';
import { refreshPush } from './push.js';
import { changePendingActivity, enqueueActivity, readActivityQueue, updateUploadedActivity } from './activityOutbox.js';
import { patchCachedActivity, dropCachedSession } from './stats.js';
import { UNDO_MS } from './undoClock.js';
import { readWait, writeWait } from './deleteHidden.js';

// Löschen mit Rückgängig (L-W05, G03 A): Die Rückfrage bleibt, danach verschwindet der Eintrag sofort aus allen Listen
// und kann 5 s lang zurückgeholt werden. Am Server gelöscht wird erst danach; ohne Netz beim nächsten Start bzw. sobald
// wieder Netz da ist. Wartende Einträge (noch nicht hochgeladen) werden gleich lokal entfernt und beim Rückgängig
// wieder eingereiht; ein schon teilweise hochgeladener wartender Eintrag wird wie bisher sofort gelöscht.

const timers = new Map();

const NAMES = { session: 'Einheit', activity: 'Aktivität', photo: 'Foto' };
/** Hinweis, wenn der Server ein Löschen ablehnt: Der Eintrag steht dann wieder in der Liste. */
export const refusedText = (kind) => `${NAMES[kind] || 'Eintrag'} nicht gelöscht: Der Server hat es abgelehnt, der Eintrag ist wieder da.`;
const refused = new Set();
/** Meldet (`kind`), wenn der Server ein vorgemerktes Löschen endgültig ablehnt; gibt das Abmelden zurück. */
export const onDeleteRefused = (f) => { refused.add(f); return () => refused.delete(f); };

async function removeSession(id) {
	await pb.collection('sessions').delete(id).catch((e) => { if (!reachedServer(e) && e?.status !== 404) throw e; });
	updateUploaded(id, null);
	dropCachedSession(id);
}
async function removeActivity(id) {
	await pb.collection('activities').delete(id).catch((e) => { if (!reachedServer(e) && e?.status !== 404) throw e; });
	patchCachedActivity(id, null);
	updateUploadedActivity(id, null);
	// Mitteilungen neu planen (lokaler Wochenrückblick der iPhone-App), wie nach dem Ändern am Server
	refreshPush().catch(() => {});
}
// Fortschrittsfoto (C4): Datei und Gegenstück erst nach den 5 s; photos.js erst hier laden (Verschlüsselung, IndexedDB)
// Gibt die gelöschten IDs zurück (samt Gegenstück), damit Listen auch das Gegenstück ausblenden.
async function removePhoto(id) {
	const { removeServerPhotoById } = await import('./photos.js');
	return removeServerPhotoById(id).catch((e) => { if (!reachedServer(e)) throw e; return [id]; });
}
const RUN = { session: removeSession, activity: removeActivity, photo: removePhoto };

function settle(id, more = []) {
	clearTimeout(timers.get(id));
	timers.delete(id);
	const v = readWait();
	const ids = [...new Set([id, ...(Array.isArray(more) ? more : [])])];
	writeWait({ wait: v.wait.filter((x) => x.id !== id), gone: [...v.gone.filter((g) => !ids.includes(g)), ...ids] });
}

function drop(id) {
	clearTimeout(timers.get(id));
	timers.delete(id);
	const v = readWait();
	writeWait({ wait: v.wait.filter((x) => x.id !== id), gone: v.gone });
}

/** Fällige Löschen ausführen (force: alle, z. B. vor dem Hochladen beim Abmelden). Fehler bleiben für später stehen. */
export async function runDueDeletes({ force = false, now = Date.now() } = {}) {
	for (const item of readWait().wait) {
		if (!force && item.due > now) continue;
		try {
			settle(item.id, await RUN[item.kind]?.(item.id));
		} catch (e) {
			// Ohne Netz: beim nächsten Versuch. Lehnt der Server das Löschen endgültig ab (z. B. 403), kommt der Eintrag
			// zurück in die Listen, statt für immer ausgeblendet am Server zu stehen (SYNC-09).
			if (Number(e?.status) > 0 && !transientError(e)) {
				drop(item.id);
				for (const f of refused) f(item.kind);
			}
		}
	}
}

function plan(item, ms) {
	clearTimeout(timers.get(item.id));
	timers.set(item.id, setTimeout(() => { timers.delete(item.id); runDueDeletes(); }, ms + 50));
}

/** Server-Eintrag zum Löschen vormerken; gibt `undo()` zurück (true = zurückgeholt). */
export function scheduleDelete(kind, id, ms = UNDO_MS, now = Date.now()) {
	const v = readWait();
	const item = { kind, id, due: now + ms };
	writeWait({ wait: [...v.wait.filter((x) => x.id !== id), item], gone: v.gone });
	plan(item, ms);
	return () => {
		const cur = readWait();
		if (!cur.wait.some((x) => x.id === id)) return false;
		clearTimeout(timers.get(id));
		timers.delete(id);
		writeWait({ wait: cur.wait.filter((x) => x.id !== id), gone: cur.gone });
		return true;
	};
}

/** Noch nicht hochgeladene Einheit löschen; `undo()` reiht sie wieder ein. Teilweise hochgeladen: sofort, ohne undo (null). */
export async function deleteWaitingSession(clientId, removeServer) {
	const entry = readOutbox().find((o) => o.client_id === clientId);
	const partial = !!entry?.sessionId;
	const gone = await deletePending(clientId, removeServer);
	if (partial) return null;
	const v = readWait();
	writeWait({ wait: v.wait, gone: [...v.gone, clientId] });
	return () => { enqueue({ ...gone, client_id: clientId }); return true; };
}

/** Noch nicht hochgeladene Aktivität löschen; `undo()` reiht sie wieder ein. */
export function deleteWaitingActivity(clientId) {
	const entry = readActivityQueue().find((a) => a.client_id === clientId);
	changePendingActivity(clientId, null);
	const v = readWait();
	writeWait({ wait: v.wait, gone: [...v.gone, clientId] });
	return () => { if (entry) enqueueActivity(entry); return !!entry; };
}

/** Beim Start und bei „online“: liegengebliebene Löschen nachholen. */
export function resumeDeletes() {
	const now = Date.now();
	for (const item of readWait().wait) plan(item, Math.max(0, item.due - now));
}
