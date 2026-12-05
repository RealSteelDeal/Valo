import '../helpers/env.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import PocketBase, { BaseAuthStore } from 'pocketbase';
import { guardSend, validAuthData, wholeBody } from '../../src/lib/safeSend.js';

// Token mit Ablauf in einer Stunde (das SDK prüft nur `exp`).
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const token = (id = 'u1') => `${b64({ alg: 'HS256' })}.${b64({ id, type: 'auth', exp: Math.floor(Date.now() / 1000) + 3600 })}.sig`;
const OLD = token();

// Antwort, deren Körper nicht mehr ankommt – wie beim Verlassen der Seite, während er noch gelesen wird.
const cut = () => Promise.reject(new TypeError('network error'));
const brokenBody = async (url) => ({ url, status: 200, headers: new Headers(), json: cut, text: cut });
const reply = (status, body) => async (url) => {
	const text = body === undefined ? '' : JSON.stringify(body);
	return { url, status, headers: new Headers(), json: async () => JSON.parse(text), text: async () => text };
};

function client({ guarded = true } = {}) {
	const pb = new PocketBase('http://127.0.0.1:1', new BaseAuthStore());
	pb.autoCancellation(false);
	pb.authStore.save(OLD, { id: 'u1', collectionName: 'users' });
	return guarded ? guardSend(pb) : pb;
}

const realFetch = globalThis.fetch;
afterEach(() => { globalThis.fetch = realFetch; });

test('validAuthData: Token und Datensatz mit id nötig', () => {
	assert.equal(validAuthData({ token: 't', record: { id: 'u1' } }), true);
	for (const bad of [undefined, null, {}, { record: {} }, { token: '', record: { id: 'u1' } }, { token: 't' }, { token: 't', record: {} }, { token: 't', record: { id: '' } }, { token: 1, record: { id: 'u1' } }]) {
		assert.equal(validAuthData(bad), false, JSON.stringify(bad));
	}
});

test('Ursache: Ohne Schutz macht das SDK aus einem abgerissenen Körper leere Daten', async () => {
	const pb = client({ guarded: false });
	// Liste: leer statt Fehler (so entstand ein Auswertungs-Cache ohne Einheiten)
	assert.deepEqual(await pb.collection('sessions').getFullList({ fetch: brokenBody }), []);
	// Anmeldung: mit einer leeren überschrieben (so landete die nächste Seite beim Login)
	await pb.collection('users').authRefresh({ fetch: brokenBody });
	assert.equal(pb.authStore.token, '');
	assert.equal(pb.authStore.isValid, false);
});

test('Abgerissener Körper: Fehler mit Status 0 (wie ohne Netz) für Listen, Datensätze und Schreibzugriffe', async () => {
	const pb = client();
	await assert.rejects(pb.collection('sessions').getFullList({ fetch: brokenBody }), (e) => e.status === 0 && !e.isAbort);
	await assert.rejects(pb.collection('users').getOne('u1', { fetch: brokenBody }), (e) => e.status === 0);
	await assert.rejects(pb.collection('sessions').create({ title: 'x' }, { fetch: brokenBody }), (e) => e.status === 0);
});

test('authRefresh mit abgerissenem Körper: Fehler, die Anmeldung bleibt unverändert', async () => {
	const pb = client();
	let changes = 0;
	pb.authStore.onChange(() => changes++);
	await assert.rejects(pb.collection('users').authRefresh({ fetch: brokenBody }), (e) => e.status === 0 && !e.isAbort);
	assert.equal(pb.authStore.token, OLD);
	assert.equal(pb.authStore.record.id, 'u1');
	assert.equal(pb.authStore.isValid, true);
	assert.equal(changes, 0);
});

test('authRefresh mit leerer bzw. unvollständiger 200-Antwort: Anmeldung bleibt', async () => {
	const pb = client();
	for (const body of [undefined, {}, { token: '', record: {} }, { token: token(), record: {} }, { record: { id: 'u1' } }]) {
		await assert.rejects(pb.collection('users').authRefresh({ fetch: reply(200, body) }), (e) => e.status === 0);
		assert.equal(pb.authStore.token, OLD, JSON.stringify(body));
	}
});

test('Vollständige Antworten wie bisher: Anmeldung übernommen, 401 meldet ab, 204 ohne Körper ist kein Fehler', async () => {
	const pb = client();
	const fresh = token();
	const r = await pb.collection('users').authRefresh({ fetch: reply(200, { token: fresh, record: { id: 'u1', collectionName: 'users' } }) });
	assert.equal(r.token, fresh);
	assert.equal(pb.authStore.token, fresh);
	const list = await pb.collection('sessions').getList(1, 10, { fetch: reply(200, { page: 1, perPage: 10, totalItems: 1, totalPages: 1, items: [{ id: 's1' }] }) });
	assert.deepEqual(list.items.map((x) => x.id), ['s1']);
	assert.equal(await pb.collection('sessions').delete('s1', { fetch: reply(204) }), true);
	await assert.rejects(pb.collection('sessions').getOne('s1', { fetch: reply(404, { message: 'Not found' }) }), (e) => e.status === 404);
	await assert.rejects(pb.collection('users').authRefresh({ fetch: reply(401, { message: 'invalid' }) }), (e) => e.status === 401);
	assert.equal(pb.authStore.isValid, false);
});

test('authWithPassword mit leerer Antwort: Fehler statt leerer Anmeldung', async () => {
	const pb = client();
	pb.authStore.clear();
	await assert.rejects(pb.collection('users').authWithPassword('a@example.at', 'x', { fetch: reply(200, {}) }), (e) => e.status === 0);
	assert.equal(pb.authStore.token, '');
	const ok = await pb.collection('users').authWithPassword('a@example.at', 'x', { fetch: reply(200, { token: OLD, record: { id: 'u1' } }) });
	assert.equal(ok.record.id, 'u1');
	assert.equal(pb.authStore.isValid, true);
});

test('Ohne eigenes fetch nimmt wholeBody das globale (zur Aufrufzeit)', async () => {
	let calls = 0;
	globalThis.fetch = async (url) => { calls++; return reply(200, { ok: 1 })(url); };
	const res = await wholeBody()('http://x/api/health', {});
	assert.deepEqual(await res.json(), { ok: 1 });
	assert.equal(calls, 1);
});

test('Die App nutzt den Schutz: Anmeldung und Auswertungs-Cache bleiben bei abgerissener Antwort', async () => {
	const { pb } = await import('../../src/lib/pb.js');
	const { loadStatsData, cachedStatsData } = await import('../../src/lib/stats.js');
	pb.authStore.save(OLD, { id: 'u1' });
	const items = { sessions: [{ id: 's1', started: '2026-12-01 10:00:00.000Z', kind: 'kraft' }], set_logs: [], cardio_logs: [] };
	globalThis.fetch = async (url) => reply(200, { page: 1, perPage: 1000, totalItems: 1, totalPages: 1, items: items[/collections\/(\w+)\//.exec(url)[1]] })(url);
	assert.equal((await loadStatsData()).sessions.length, 1);
	globalThis.fetch = brokenBody;
	const r = await loadStatsData();
	assert.equal(r.offline, true);
	assert.equal(r.sessions.length, 1);
	assert.equal(cachedStatsData().sessions.length, 1);
	await assert.rejects(pb.collection('users').authRefresh(), (e) => e.status === 0);
	assert.equal(pb.authStore.token, OLD);
	pb.authStore.clear();
});
