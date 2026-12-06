// Datenexport „alles von mir“ (Freunde-Paket F4, Konzept freunde.md 3.8): Zählen im Strom, Wartendes anhängen,
// Entschlüsseln mit dem Schlüssel des Geräts, abgerissener Strom, Fehler. Vgl. backend/account/export_test.go.
import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { sessionCounter, pendingParts, completeExport, parseExport, exportFileName, fileSize, runExport, EXPORT_FORMAT } from '../../src/lib/exportData.js';
import { encryptField } from '../../src/lib/vault.js';
import { pb } from '../../src/lib/pb.js';
import { pendingSecretValues } from '../../src/lib/userField.js';
import '../../src/lib/profile.js';
import '../../src/lib/body.js';
import '../../src/lib/coach.js';

const UID = 'abc123def456ghi';
const KID = '0123456789abcdef';
const SRC = readFileSync(new URL('../../src/lib/exportData.js', import.meta.url), 'utf8');

beforeEach(() => localStorage.clear());

test('Zähler findet jede Einheit auch über Stückgrenzen, aber keinen Text mit dem Wort', () => {
	const body = JSON.stringify({ format: EXPORT_FORMAT, account: { note: 'cardio_logs":' }, sessions: [{ id: 's1', cardio_logs: [], note: 'x "cardio_logs": y' }, { id: 's2', cardio_logs: [] }] });
	// Im JSON-Text steht vor dem Anführungszeichen ein Backslash, deshalb zählen nur die zwei Schlüssel.
	for (const size of [1, 3, 7, 13, body.length]) {
		const feed = sessionCounter();
		let n = 0;
		for (let i = 0; i < body.length; i += size) n = feed(body.slice(i, i + size));
		assert.equal(n, 2, `Stückgröße ${size}`);
	}
});

test('Wartende Einheiten und Aktivitäten kommen mit pending: true und exercise_key dazu', () => {
	const outbox = [{ client_id: 'c1', session: { started: '2026-12-05T08:00:00Z', kind: 'kraft', duration_min: 50 }, sets: [{ key: 'bp', set_no: 1, kg: 40, reps: 12 }], cardio: [{ phase: 'ausdauer', minutes: 20 }] }];
	const acts = [{ client_id: 'a1', type: 'gehen', duration_min: 30, busy: true, error: 'x' }];
	const p = pendingParts(outbox, acts);
	assert.deepEqual(p.sessions, [{ started: '2026-12-05T08:00:00Z', kind: 'kraft', duration_min: 50, client_id: 'c1', set_logs: [{ set_no: 1, kg: 40, reps: 12, exercise_key: 'bp' }], cardio_logs: [{ phase: 'ausdauer', minutes: 20 }], pending: true }]);
	assert.deepEqual(p.activities, [{ client_id: 'a1', type: 'gehen', duration_min: 30, pending: true }]);
	assert.deepEqual(pendingParts(), { sessions: [], activities: [] });
});

test('Upload abgebrochen: eine am Server schon angelegte wartende Einheit steht nur einmal in der Datei, mit allen Sätzen', async () => {
	const server = [
		{ id: 's0', client_id: 'c0', set_logs: [], cardio_logs: [] },
		{ id: 's1', client_id: 'c1', created: '2026-12-05 08:50:00Z', title: 'A', set_logs: [{ set_no: 1, exercise_key: 'bp' }], cardio_logs: [] }
	];
	const outbox = [
		{ client_id: 'c1', sessionId: 's1', doneSets: 1, session: { title: 'A', duration_min: 50 }, sets: [{ key: 'bp', set_no: 1 }, { key: 'bp', set_no: 2 }, { key: 'lz', set_no: 1 }], cardio: [{ phase: 'ausdauer', minutes: 20 }] },
		{ client_id: 'c2', session: { title: 'B' }, sets: [], cardio: [] }
	];
	const out = await completeExport({ format: EXPORT_FORMAT, account: { id: UID }, sessions: server }, { outbox });
	assert.deepEqual(out.sessions.map((s) => s.client_id), ['c0', 'c1', 'c2']);
	const c1 = out.sessions[1];
	assert.equal(c1.id, 's1');
	assert.equal(c1.created, '2026-12-05 08:50:00Z');
	assert.equal(c1.pending, true);
	assert.equal(c1.set_logs.length, 3);
	assert.equal(c1.cardio_logs.length, 1);
	assert.equal(out.sessions[0].pending, undefined);
	// Ohne sessionId zählt die client_id (Einheit angelegt, Antwort abgerissen)
	const byClient = await completeExport({ format: EXPORT_FORMAT, account: { id: UID }, sessions: server }, { outbox: [{ client_id: 'c1', session: {}, sets: [], cardio: [] }] });
	assert.equal(byClient.sessions.length, 2);
	assert.equal(byClient.sessions[1].id, 's1');
});

test('Verschlüsselte Angaben: mit Schlüssel lesbar, ohne Schlüssel bzw. mit falschem bleibt der Chiffretext', async () => {
	const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
	const other = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
	const enc = await encryptField(key, KID, UID, 'body_log', [{ date: '2026-12-01', kg: 80 }]);
	const data = { format: EXPORT_FORMAT, account: { id: UID, e2e_on: true, body_log: null, enc_body_log: enc }, sessions: [] };

	const open = await completeExport(data, { key: { key, kid: KID } });
	assert.equal(open.decrypted, true);
	assert.deepEqual(open.account.body_log, [{ date: '2026-12-01', kg: 80 }]);
	assert.equal('enc_body_log' in open.account, false);

	const locked = await completeExport(data, {});
	assert.equal(locked.decrypted, false);
	assert.deepEqual(locked.account.enc_body_log, enc);

	const wrong = await completeExport(data, { key: { key: other, kid: KID } });
	assert.equal(wrong.decrypted, false);
	assert.deepEqual(wrong.account.enc_body_log, enc);

	const plain = await completeExport({ format: EXPORT_FORMAT, account: { id: UID, e2e_on: false }, sessions: [{ id: 's1' }] }, { outbox: [{ client_id: 'c1', session: {} }] });
	assert.equal('decrypted' in plain, false);
	assert.deepEqual(plain.sessions.map((s) => s.id ?? s.client_id), ['s1', 'c1']);
});

test('Angaben nur auf dem Gerät (neues Konto ohne Einrichtung) stehen im Export und in account_pending', async () => {
	const data = { format: EXPORT_FORMAT, account: { id: UID, e2e_on: false, profile: null, coach: null, body_log: [{ date: '2026-11-30', kg: 81 }] }, sessions: [] };
	const none = await completeExport(data, {});
	assert.equal('account_pending' in none, false);
	assert.equal(none.account.profile, null);

	// echtes Kontofeld: lokal geändert, nie hochgeladen (dirty) → mit dem Serverstand zusammengeführt wie beim Abgleich
	pb.authStore.save('tok', { id: UID, created: '2026-12-05 10:00:00.000Z' });
	try {
		localStorage.setItem('tl-profile', JSON.stringify({ value: { sex: 'f', birth_year: 1990, weight_kg: 70 }, dirty: true }));
		localStorage.setItem('tl-body_log', JSON.stringify({ value: [{ date: '2026-12-05', kg: 80 }], dirty: true, base: [] }));
		localStorage.setItem('tl-coach', JSON.stringify({ value: { v: 1, experience: 'lt6m' }, dirty: false }));
		const out = await completeExport(data, { local: pendingSecretValues });
		assert.deepEqual([...out.account_pending].sort(), ['body_log', 'profile']);
		assert.equal(out.account.profile.weight_kg, 70);
		assert.deepEqual(out.account.body_log.map((e) => e.date), ['2026-11-30', '2026-12-05'], 'Serverstand bleibt, lokaler Tag kommt dazu');
		assert.equal(out.account.coach, null, 'abgeglichene Felder kommen vom Server');
	} finally {
		pb.authStore.clear();
	}
});

test('Abgerissener oder fremder Strom ist kein Export', () => {
	const ok = JSON.stringify({ format: EXPORT_FORMAT, v: 1, account: {}, sessions: [] });
	assert.ok(parseExport(ok));
	assert.equal(parseExport(ok.slice(0, -1)), null);
	assert.equal(parseExport('{"format":"anders","sessions":[]}'), null);
	assert.equal(parseExport(''), null);
});

test('Dateiname mit dem Datum des Geräts, Größe in kB/MB', () => {
	assert.equal(exportFileName(new Date(2026, 11, 6, 23, 30)), 'trainingslog-export-2026-12-06.json');
	assert.equal(fileSize(512), '512 B');
	assert.equal(fileSize(840_000), '840 kB');
	assert.equal(fileSize(2_345_678), '2,3 MB');
});

const stream = (text, size = 50) => {
	const bytes = new TextEncoder().encode(text);
	let i = 0;
	return { getReader: () => ({ read: async () => (i >= bytes.length ? { done: true } : { done: false, value: bytes.slice(i, (i += size)) }) }) };
};

test('Ganzer Ablauf: zählt vorab, meldet Fortschritt, hängt Wartendes an; Fehler als deutscher Text', async () => {
	const send = pb.send;
	pb.authStore.save('tok', { id: UID });
	try {
		pb.send = async (path, opts) => { assert.equal(path, '/api/account/export'); assert.equal(opts.query.count, 1); return { sessions: 2 }; };
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c9', session: { kind: 'kraft' }, sets: [], cardio: [] }]));
		const body = JSON.stringify({ format: EXPORT_FORMAT, v: 1, account: { id: UID }, activities: [], sessions: [{ id: 's1', cardio_logs: [] }, { id: 's2', cardio_logs: [] }] });
		const seen = [];
		let auth;
		const r = await runExport({ onProgress: (p) => seen.push(p.done), fetchFn: async (url, o) => { auth = o.headers.Authorization; return { ok: true, status: 200, body: stream(body) }; }, now: new Date(2026, 11, 6) });
		assert.equal(auth, 'tok');
		assert.equal(seen[0], 0);
		assert.equal(seen.at(-1), 2);
		assert.equal(r.name, 'trainingslog-export-2026-12-06.json');
		assert.equal(r.pending, 1);
		const out = JSON.parse(await r.blob.text());
		assert.deepEqual(out.sessions.map((s) => s.id ?? s.client_id), ['s1', 's2', 'c9']);

		const err = (status) => runExport({ fetchFn: async () => ({ ok: false, status }) }).then(() => null, (e) => e.code);
		assert.equal(await err(429), 'limit');
		assert.equal(await err(401), 'auth');
		assert.equal(await err(500), 'server');
		assert.equal(await runExport({ fetchFn: async () => ({ ok: true, status: 200, body: stream(body.slice(0, -2)) }) }).then(() => null, (e) => e.code), 'broken');
		assert.equal(await runExport({ fetchFn: async () => { throw new TypeError('Failed to fetch'); } }).then(() => null, (e) => e.code), 'offline');
		pb.send = async () => { throw Object.assign(new Error('offline'), { status: 0 }); };
		const offline = await runExport({ fetchFn: async () => assert.fail('kein Abruf ohne Netz') }).then(() => null, (e) => e);
		assert.equal(offline.code, 'offline');
		assert.match(offline.message, /Keine Verbindung/);

		const ctrl = new AbortController();
		ctrl.abort();
		assert.equal(await runExport({ signal: ctrl.signal }).then(() => null, (e) => e.name), 'AbortError');
	} finally {
		pb.send = send;
		pb.authStore.clear();
	}
});

test('Datenschutz: der Export geht nie an Mitteilungen, CSV oder Health und lädt nur vom eigenen Server', () => {
	const imports = SRC.match(/^import .*$/gm).join('\n');
	assert.ok(!/push|localNotify|health|csv|stats/i.test(imports), 'keine Verbindung zu Mitteilungen, CSV oder Health');
	assert.match(SRC, /pb\.buildURL\('\/api\/account\/export'\)/);
});
