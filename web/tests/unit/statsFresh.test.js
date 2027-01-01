// Code-Review 23. 12. 2026 (EINHEIT-06, SEITEN-01, SEITEN-02): Start, Verlauf und Pausen-Sheet nehmen den zuletzt
// geladenen Stand, solange er frisch ist und nichts geschrieben wurde; zwei Aufrufer zugleich teilen sich einen Abruf.
import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadStatsData, cachedStatsData, STATS_FRESH_MS } from '../../src/lib/stats.js';
import { pb } from '../../src/lib/pb.js';

function setup() {
	localStorage.clear();
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	const calls = { n: 0 };
	let rows = [];
	pb.collection = (c) => ({ getFullList: async () => { if (c === 'sessions') calls.n++; await new Promise((r) => setTimeout(r, 2)); return c === 'sessions' ? rows : []; } });
	return { calls, set: (r) => (rows = r) };
}
// Ein Schreibzugriff über den Client, der am (fehlenden) Server scheitert: zählt trotzdem als geschrieben
async function write(path = '/api/collections/sessions/records', method = 'POST') {
	const orig = globalThis.fetch;
	globalThis.fetch = async () => { throw new TypeError('kein Netz'); };
	try { await pb.send(path, { method, body: {} }); } catch { /* erwartet */ } finally { globalThis.fetch = orig; }
}

test('frischer Stand: zweiter Aufruf mit maxAge ohne Abruf, ohne maxAge immer mit', async () => {
	const { calls, set } = setup();
	set([{ id: 's1' }]);
	assert.equal((await loadStatsData({ maxAge: STATS_FRESH_MS })).sessions.length, 1);
	assert.equal(calls.n, 1);
	set([{ id: 's1' }, { id: 's2' }]);
	const again = await loadStatsData({ maxAge: STATS_FRESH_MS });
	assert.equal(calls.n, 1, 'kein neuer Abruf');
	assert.equal(again.sessions.length, 1);
	assert.equal(again.offline, false);
	assert.equal((await loadStatsData()).sessions.length, 2);
	assert.equal(calls.n, 2);
});

test('nach einem Schreibzugriff gilt der Stand als alt', async () => {
	const { calls, set } = setup();
	set([{ id: 's1' }]);
	await loadStatsData({ maxAge: STATS_FRESH_MS });
	const before = calls.n;
	await write();
	set([{ id: 's1' }, { id: 's2' }]);
	assert.equal((await loadStatsData({ maxAge: STATS_FRESH_MS })).sessions.length, 2);
	assert.equal(calls.n, before + 1);
});

// 29. 12. 2026: Verlauf schreibt beim Öffnen Tipps und Erfolge ans Konto und lud danach für „Einheiten“ alles noch einmal
test('Kontofelder lassen den Stand frisch, ein Batch (Hochladen, Bearbeiten) nicht', async () => {
	const { calls } = setup();
	await write();
	await loadStatsData({ maxAge: STATS_FRESH_MS });
	const before = calls.n;
	await write('/api/collections/users/records/u1', 'PATCH');
	await loadStatsData({ maxAge: STATS_FRESH_MS });
	assert.equal(calls.n, before);
	await write('/api/batch');
	await loadStatsData({ maxAge: STATS_FRESH_MS });
	assert.equal(calls.n, before + 1);
});

test('abgelaufen bzw. anderes Konto: neuer Abruf', async () => {
	const { calls } = setup();
	await loadStatsData({ maxAge: STATS_FRESH_MS });
	const before = calls.n;
	await new Promise((r) => setTimeout(r, 15));
	await loadStatsData({ maxAge: 10 });
	assert.equal(calls.n, before + 1, 'älter als maxAge');
	pb.authStore.save('t', { id: 'u2', collectionId: '_pb_users_auth_', collectionName: 'users' });
	await loadStatsData({ maxAge: STATS_FRESH_MS });
	assert.equal(calls.n, before + 2, 'anderes Konto');
});

test('zwei Aufrufer zugleich teilen sich einen Abruf; nach einem Schreibzugriff dazwischen nicht', async () => {
	const { calls } = setup();
	await write(); // frischen Stand der Tests davor entwerten
	const start = calls.n;
	await Promise.all([loadStatsData({ maxAge: STATS_FRESH_MS }), loadStatsData({ maxAge: STATS_FRESH_MS })]);
	assert.equal(calls.n, start + 1);
	await write();
	const a = loadStatsData({ maxAge: STATS_FRESH_MS });
	await write();
	const b = loadStatsData({ maxAge: STATS_FRESH_MS });
	await Promise.all([a, b]);
	assert.equal(calls.n, start + 3);
});

test('ohne Netz nie „frisch“: der nächste Aufruf versucht es wieder', async () => {
	const { set } = setup();
	set([{ id: 's1' }]);
	await loadStatsData(); // Cache liegt vor: nur dann könnte der Frische-Zweig fälschlich greifen
	await write();
	let n = 0;
	pb.collection = () => ({ getFullList: async () => { n++; throw new Error('offline'); } });
	assert.equal((await loadStatsData({ maxAge: STATS_FRESH_MS })).offline, true);
	const before = n;
	await loadStatsData({ maxAge: STATS_FRESH_MS });
	assert.ok(n > before);
});

test('cachedStatsData liest den Text nur neu, wenn er sich geändert hat', async () => {
	const { set } = setup();
	set([{ id: 's1' }]);
	await loadStatsData();
	const a = cachedStatsData();
	assert.equal(cachedStatsData(), a, 'dasselbe Objekt');
	const raw = JSON.parse(localStorage.getItem('tl-stats') ?? 'null');
	assert.ok(raw, 'Schlüssel des Caches');
	localStorage.setItem('tl-stats', JSON.stringify({ ...raw, sessions: [] }));
	assert.deepEqual(cachedStatsData().sessions, []);
});

test('Speicher voll: der Stand gilt nicht als frisch, der nächste Aufruf lädt neu', async () => {
	const { calls, set } = setup();
	set([{ id: 's1' }]);
	await loadStatsData();
	await write();
	const orig = localStorage.setItem;
	localStorage.setItem = () => { throw new Error('QuotaExceededError'); };
	try {
		set([{ id: 's1' }, { id: 's2' }]);
		assert.equal((await loadStatsData({ maxAge: STATS_FRESH_MS })).sessions.length, 2);
		const before = calls.n;
		assert.equal((await loadStatsData({ maxAge: STATS_FRESH_MS })).sessions.length, 2, 'nicht der alte Stand aus dem Speicher');
		assert.equal(calls.n, before + 1);
	} finally {
		localStorage.setItem = orig;
	}
});

test('ohne Netz laut Browser: kein Frische-Treffer', async () => {
	const { calls } = setup();
	await write();
	await loadStatsData({ maxAge: STATS_FRESH_MS });
	const before = calls.n;
	const desc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
	Object.defineProperty(globalThis, 'navigator', { value: { onLine: false }, configurable: true });
	try {
		await loadStatsData({ maxAge: STATS_FRESH_MS });
		assert.equal(calls.n, before + 1);
	} finally {
		if (desc) Object.defineProperty(globalThis, 'navigator', desc); else delete globalThis.navigator;
	}
});

test('Übernommene Einheiten tragen ein Kennzeichen; Sätze ohne leere Felder lesen sich gleich', async () => {
	const { buildEntries } = await import('../../src/lib/stats.js');
	const cat = { exercises: [{ id: 'e', key: 'a' }], templates: [] };
	const session = (client_id) => ({ id: 's', started: '2026-03-02T06:05:00.000Z', kind: 'kraft', client_id });
	const full = { session: 's', exercise: 'e', set_no: 1, kg: 0, reps: 5, seconds: 0, type: '', failure: false, rpe: 0, unsure: false };
	const row = (set, id = 'x') => buildEntries({ sessions: [session(id)], sets: [set] }, [], cat)[0];
	assert.deepEqual(row({ session: 's', exercise: 'e', set_no: 1, reps: 5 }), row(full));
	assert.equal(row(full, 'imp-hevy-1').imported, true);
	assert.ok(!('imported' in row(full)));
});
