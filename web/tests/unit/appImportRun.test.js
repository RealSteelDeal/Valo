// „Einheiten übernehmen“: Hochladen in Batches, Wiederholen und Zurücknehmen (appImportRun.js)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { recordOps, packRecords, runImport, removeSessions, partialIds, clearPartials, BATCH_MAX } from '../../src/lib/appImportRun.js';

const rec = (i, n = 3) => ({ session: { client_id: `imp-strong-${i}`, title: 'X' }, sets: Array.from({ length: n }, (_, k) => ({ key: 'a', set_no: k + 1, kg: 50, reps: 5, seconds: 0 })), cardio: [] });
const opts = { user: 'u1', exIdByKey: { a: 'ex1' } };

/** Server-Attrappe: Batch = Transaktion, `client_id` eindeutig; `fail(nr, ops)` wirft vor bzw. (after) nach dem Ausführen. */
function server({ fail = () => null } = {}) {
	const db = { sessions: new Map(), children: [], batches: 0 };
	const apply = (ops) => {
		const ids = new Set([...db.sessions.values()].map((s) => s.client_id));
		for (const o of ops) if (o.col === 'sessions' && o.op === 'create' && ids.has(o.data.client_id)) throw Object.assign(new Error(), { status: 400, response: { data: { requests: { 0: { response: { data: { client_id: { code: 'validation_not_unique' } } } } } } } });
		for (const o of ops) {
			if (o.op === 'delete') db.sessions.delete(o.id);
			else if (o.op === 'update') Object.assign(db.sessions.get(o.id), o.data);
			else if (o.col === 'sessions') db.sessions.set(o.data.id, { ...o.data });
			else db.children.push(o);
		}
	};
	const pb = {
		createBatch() {
			const ops = [];
			return {
				collection: (col) => ({ create: (data) => ops.push({ col, op: 'create', data }), update: (id, data) => ops.push({ col, op: 'update', id, data }), delete: (id) => ops.push({ col, op: 'delete', id }) }),
				async send() {
					db.batches++;
					assert.ok(ops.length <= BATCH_MAX, `${ops.length} Anfragen`);
					const f = fail(db.batches, ops);
					if (f && !f.after) throw f;
					apply(ops);
					if (f) throw f;
				}
			};
		},
		collection: () => ({ getFullList: async () => [...db.sessions.values()].map(({ id, client_id }) => ({ id, client_id })), delete: async (id) => { if (!db.sessions.delete(id)) throw Object.assign(new Error(), { status: 404 }); } })
	};
	return { db, pb };
}

test('Mehrere Einheiten je Batch, nie über der Grenze; Sätze hängen an ihrer Einheit', async () => {
	const { db, pb } = server();
	const list = Array.from({ length: 60 }, (_, i) => rec(i, 9));
	const seen = [];
	const r = await runImport(pb, list, { ...opts, onprogress: (n) => seen.push(n) });
	assert.deepEqual([r.done, r.failed, r.error], [60, 0, null]);
	assert.equal(db.batches, 6);
	assert.deepEqual(seen, [10, 20, 30, 40, 50, 60]);
	assert.equal(db.children.length, 540);
	assert.ok(db.children.every((c) => db.sessions.has(c.data.session) && c.data.exercise === 'ex1' && !('key' in c.data) && !('seconds' in c.data)));
	assert.ok([...db.sessions.keys()].every((id) => /^[a-z0-9]{15}$/.test(id)));
});

test('Einheit mit mehr als 99 Sätzen: in Teilen, die Kennung gilt erst am Ende', async () => {
	const steps = recordOps(rec(1, 230), opts);
	assert.deepEqual(steps.map((s) => s.length), [100, 99, 33]);
	assert.equal(steps[0][0].data.client_id, 'imp-strong-1-teil');
	assert.equal(packRecords([steps, recordOps(rec(2), opts), recordOps(rec(3), opts)]).length, 2);
	const { db, pb } = server({ fail: (n) => (n === 2 ? Object.assign(new Error(), { status: 0 }) : null) });
	const r = await runImport(pb, [rec(1, 230)], opts);
	assert.ok(r.error);
	assert.equal(partialIds([...db.sessions.values()]).length, 1);
	const ok = server();
	await runImport(ok.pb, [rec(1, 230)], opts);
	assert.deepEqual([...ok.db.sessions.values()].map((s) => s.client_id), ['imp-strong-1']);
	assert.equal(ok.db.children.length, 230);
});

test('Abbruch: der zweite Lauf führt fort; verlorene Antwort legt nichts doppelt an', async () => {
	const { db, pb } = server({ fail: (n) => (n === 2 ? Object.assign(new Error(), { status: 0, after: true }) : null) });
	const list = Array.from({ length: 30 }, (_, i) => rec(i, 9));
	const first = await runImport(pb, list, opts);
	assert.equal(first.done, 10);
	assert.ok(first.error);
	const again = await runImport(pb, list.slice(10), opts);
	assert.deepEqual([again.done, again.failed, again.error], [20, 0, null]);
	assert.equal(db.sessions.size, 30);
	assert.equal(db.children.length, 270);
});

test('Eine abgewiesene Einheit hält die anderen nicht auf', async () => {
	const bad = (ops) => ops.some((o) => o.data?.client_id === 'imp-strong-3');
	const { db, pb } = server({ fail: (_, ops) => (bad(ops) ? Object.assign(new Error(), { status: 400 }) : null) });
	const r = await runImport(pb, [1, 2, 3, 4].map((i) => rec(i)), opts);
	assert.deepEqual([r.done, r.failed, r.reason.status], [3, 1, 400]);
	assert.equal(db.sessions.size, 3);
});

test('Anhalten vor dem nächsten Batch; Zurücknehmen löscht alle, auch wenn eine schon fehlt', async () => {
	const { db, pb } = server();
	let n = 0;
	const r = await runImport(pb, Array.from({ length: 30 }, (_, i) => rec(i, 9)), { ...opts, stopped: () => n++ > 0 });
	assert.equal(r.done, 10);
	const ids = [...db.sessions.keys()];
	await removeSessions(pb, ids);
	assert.equal(db.sessions.size, 0);
	const gone = server({ fail: () => Object.assign(new Error(), { status: 400 }) });
	await removeSessions(gone.pb, ['weg']);
	await assert.rejects(removeSessions(server({ fail: () => Object.assign(new Error(), { status: 0 }) }).pb, ['a']));
});

test('Große Einheit nach einem Abbruch: ein angefangener Teil gilt nie als übernommen, die volle Kennung schon', async () => {
	const lost = (n) => (n === 2 ? Object.assign(new Error(), { status: 0 }) : null);
	const { db, pb } = server({ fail: lost });
	await runImport(pb, [rec(1, 150)], opts);
	const stale = await runImport(pb, [rec(1, 150)], opts);
	assert.deepEqual([stale.done, stale.failed], [0, 1]);
	await clearPartials(pb);
	assert.equal(db.sessions.size, 0);
	assert.equal((await runImport(pb, [rec(1, 150)], opts)).done, 1);
	assert.deepEqual([...db.sessions.values()].map((s) => s.client_id), ['imp-strong-1']);
});
