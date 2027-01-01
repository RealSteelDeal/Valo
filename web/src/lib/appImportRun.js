// Übernommene Einheiten hochladen und zurücknehmen (`appImport.js` liest und bereitet auf). Bewusst nicht über die Outbox:
// Sie liegt in localStorage (Platz für wenige Einheiten) und sendet jeden Satz einzeln; ein Verlauf aus Strong hat
// Tausende. Stattdessen nur mit Netz und in Batches: Ein Batch ist eine Transaktion, eine Einheit steht also ganz oder gar
// nicht am Server. Die `client_id` hängt nur an der Startzeit: Nach einem Abbruch führt ein zweiter Lauf fort, nichts
// entsteht doppelt.
import { newId } from './exercises.js';
import { transientError } from './safeSend.js';
import { PART, isPartial } from './appImport.js';

/** Grenze des Servers je Batch (`1796140800_enable_batch.js`). */
export const BATCH_MAX = 100;
const DELETE_PACK = 50;

const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, i * n + n));

/**
 * Anfragen einer Einheit: [[op, …], …], je innerer Liste ein Batch. op = { col, op, id?, data? }. Hat sie mehr Sätze, als ein
 * Batch fasst, trägt sie bis zum letzten Teil die Endung `PART`: So bleibt ein Abbruch erkennbar.
 */
export function recordOps({ session, sets, cardio }, { user, exIdByKey, id = newId('', 15) }) {
	const children = [
		...sets.map(({ key, seconds, ...s }) => ({ col: 'set_logs', op: 'create', data: { session: id, exercise: exIdByKey[key], ...s, ...(seconds ? { seconds } : {}) } })),
		...cardio.map((c) => ({ col: 'cardio_logs', op: 'create', data: { session: id, ...c } }))
	];
	const create = (client_id) => ({ col: 'sessions', op: 'create', data: { id, user, ...session, client_id } });
	if (children.length < BATCH_MAX) return [[create(session.client_id), ...children]];
	const [first, ...rest] = [children.slice(0, BATCH_MAX - 1), ...chunks(children.slice(BATCH_MAX - 1), BATCH_MAX - 1)];
	rest[rest.length - 1].push({ col: 'sessions', op: 'update', id, data: { client_id: session.client_id } });
	return [[create(session.client_id + PART), ...first], ...rest];
}

/** Einheiten zu Batches packen, solange sie zusammen hineinpassen: [{ n (Einheiten), steps: [[op]] }]. */
export function packRecords(list) {
	const packs = [];
	for (const steps of list) {
		const last = packs[packs.length - 1];
		if (steps.length === 1 && last && last.steps.length === 1 && last.steps[0].length + steps[0].length <= BATCH_MAX) {
			last.steps[0].push(...steps[0]);
			last.single.push(steps);
		} else packs.push({ steps: steps.map((s) => [...s]), single: [steps] });
	}
	return packs;
}

async function send(pb, ops) {
	const batch = pb.createBatch();
	for (const o of ops) {
		const c = batch.collection(o.col);
		if (o.op === 'create') c.create(o.data);
		else if (o.op === 'update') c.update(o.id, o.data);
		else c.delete(o.id);
	}
	await batch.send();
}

/** Der Server kennt die `client_id` schon (Antwort eines früheren Versuchs verloren): Die Einheit ist übernommen. */
const alreadyThere = (e) => /validation_not_unique/.test(JSON.stringify(e?.response?.data ?? ''));

/** Große Einheit: Belegt ist nur die volle Kennung ein Beleg, nicht die eines angefangenen Teils (`PART`). */
const finished = async (pb, partId) => {
	const rows = await serverImports(pb).catch(() => []);
	return rows.some((s) => s.client_id === partId.slice(0, -PART.length));
};
const serverImports = (pb) => pb.collection('sessions').getFullList({ filter: `client_id ~ 'imp-%'`, fields: 'id,client_id' });

/** Angefangene große Einheiten wegräumen, nach dem Stand am Server: Der am Gerät kennt einen Abbruch ohne Netz nicht. Wirft ohne Netz. */
export async function clearPartials(pb) {
	await removeSessions(pb, partialIds(await serverImports(pb)));
}

/**
 * Hochladen. `onprogress(n)` nach jedem Batch, `stopped()` bricht vor dem nächsten ab. → { done, failed, error }:
 * `error` = vorübergehender Fehler (kein Netz …), der Rest wartet; `failed` = vom Server abgewiesene Einheiten.
 */
export async function runImport(pb, records, { user, exIdByKey, onprogress = () => {}, stopped = () => false }) {
	const packs = packRecords(records.map((r) => recordOps(r, { user, exIdByKey })));
	const res = { done: 0, failed: 0, error: null, reason: null };
	for (const pack of packs) {
		if (stopped()) return res;
		try {
			for (const ops of pack.steps) await send(pb, ops);
			res.done += pack.single.length;
		} catch (e) {
			if (transientError(e)) return { ...res, error: e };
			// Eine Einheit lässt den ganzen Batch scheitern: einzeln, damit die anderen durchkommen
			for (const steps of pack.single) {
				try {
					if (pack.single.length === 1) throw e;
					for (const ops of steps) await send(pb, ops);
					res.done++;
				} catch (err) {
					if (transientError(err)) return { ...res, error: err };
					const first = steps[0][0].data;
					const there = alreadyThere(err) && (steps.length === 1 || (await finished(pb, first.client_id)));
					if (there) res.done++;
					else {
						res.failed++;
						res.reason ??= err;
					}
					if (steps.length > 1) await pb.collection('sessions').delete(first.id).catch(() => {});
				}
			}
		}
		onprogress(res.done + res.failed);
	}
	return res;
}

/** Angefangene große Einheiten eines abgebrochenen Laufs (`PART`). */
export const partialIds = (sessions) => (sessions || []).filter((s) => isPartial(s.client_id)).map((s) => s.id);

/** Einheiten samt Sätzen löschen (Kaskade am Server). Inzwischen anderswo Gelöschtes zählt als erledigt. */
export async function removeSessions(pb, ids, { onprogress = () => {} } = {}) {
	let n = 0;
	for (const pack of chunks(ids, DELETE_PACK)) {
		try {
			await send(pb, pack.map((id) => ({ col: 'sessions', op: 'delete', id })));
		} catch (e) {
			if (transientError(e)) throw e;
			for (const id of pack) await pb.collection('sessions').delete(id).catch((err) => { if (err?.status !== 404) throw err; });
		}
		onprogress(n += pack.length);
	}
}
