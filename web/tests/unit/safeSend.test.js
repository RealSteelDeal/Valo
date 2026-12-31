import '../helpers/env.js';
import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import PocketBase, { BaseAuthStore } from 'pocketbase';
import { actionError, guardSend, loginError, noConnection, reachedServer, validAuthData, wholeBody } from '../../src/lib/safeSend.js';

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

test('Abgerissener Körper nach 2xx: der Fehler trägt den Status (reachedServer), ohne Antwort nicht', async () => {
	const pb = client();
	const lost = await pb.collection('set_logs').create({ kg: 60 }, { fetch: brokenBody }).catch((e) => e);
	assert.equal(lost.status, 0);
	assert.equal(noConnection(lost), true);
	assert.equal(reachedServer(lost), true);
	const offline = await pb.collection('set_logs').create({ kg: 60 }, { fetch: async () => { throw new TypeError('Failed to fetch'); } }).catch((e) => e);
	assert.equal(offline.status, 0);
	assert.equal(noConnection(offline), true);
	assert.equal(reachedServer(offline), false);
	const created = await pb.collection('sessions').create({ kg: 60 }, { fetch: async (url) => ({ ...(await brokenBody(url)), status: 201 }) }).catch((e) => e);
	assert.equal(reachedServer(created), true);
	assert.equal(reachedServer(new Error('x')), false);
	assert.equal(noConnection(new Error('x')), false);
	assert.equal(noConnection(undefined), false);
});

test('Abgerissener Körper bei Fehlerstatus: Status bleibt wie bisher (401 meldet ab, 400 ist kein Netzfehler)', async () => {
	const pb = client();
	const failing = (status) => async (url) => ({ ...(await brokenBody(url)), status });
	const dup = await pb.collection('sessions').create({ client_id: 'a' }, { fetch: failing(400) }).catch((e) => e);
	assert.equal(dup.status, 400);
	assert.equal(reachedServer(dup), false);
	await assert.rejects(pb.collection('users').authRefresh({ fetch: failing(401) }), (e) => e.status === 401);
	assert.equal(pb.authStore.isValid, false);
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

test('loginError: nur eine Ablehnung verdächtigt E-Mail und Passwort, Status 0 heißt keine Verbindung', async () => {
	const pb = client();
	pb.authStore.clear();
	const empty = await pb.collection('users').authWithPassword('a@example.at', 'x', { fetch: reply(200) }).catch((e) => e);
	const cutOff = await pb.collection('users').authWithPassword('a@example.at', 'x', { fetch: brokenBody }).catch((e) => e);
	const offline = await pb.collection('users').authWithPassword('a@example.at', 'x', { fetch: async () => { throw new TypeError('Failed to fetch'); } }).catch((e) => e);
	const wrong = await pb.collection('users').authWithPassword('a@example.at', 'x', { fetch: reply(400, { message: 'Failed to authenticate.' }) }).catch((e) => e);
	const server = await pb.collection('users').authWithPassword('a@example.at', 'x', { fetch: reply(502, {}) }).catch((e) => e);
	const net = 'Keine Verbindung – Anmeldung gerade nicht möglich. Mit Netz noch einmal versuchen.';
	for (const e of [empty, cutOff, offline]) assert.equal(loginError(e), net);
	assert.equal(loginError(wrong), 'Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.');
	assert.equal(loginError({ status: 401 }), 'Anmeldung fehlgeschlagen. E-Mail und Passwort prüfen.');
	assert.equal(loginError(wrong, false), net);
	assert.equal(loginError(server), 'Anmeldung gerade nicht möglich – in ein paar Minuten noch einmal versuchen.');
});

test('actionError: deutsch statt „Something went wrong.“, abgerissene Antwort nach 2xx eigens', async () => {
	const pb = client();
	const offline = await pb.send('/api/hr/key', { method: 'POST', fetch: async () => { throw new TypeError('Failed to fetch'); } }).catch((e) => e);
	const cutOff = await pb.send('/api/hr/key', { method: 'POST', fetch: brokenBody }).catch((e) => e);
	const denied = await pb.send('/api/hr/key', { method: 'POST', fetch: reply(403, { message: 'Nicht erlaubt.' }) }).catch((e) => e);
	assert.equal(offline.message, 'Something went wrong.'); // ohne Unterscheidung stünde das in der App
	assert.equal(actionError(offline), 'Keine Verbindung – mit Netz noch einmal versuchen.');
	assert.equal(actionError(offline, 'Kein Netz – nichts geändert.'), 'Kein Netz – nichts geändert.');
	assert.match(actionError(cutOff), /^Die Antwort kam nicht ganz an/);
	assert.equal(actionError(denied), 'Hat nicht geklappt: Nicht erlaubt.');
	assert.equal(actionError(new Error('Registrierung abgelehnt')), 'Hat nicht geklappt: Registrierung abgelehnt');
	for (const e of [offline, cutOff, denied]) assert.doesNotMatch(actionError(e), /Something went wrong/);
});

test('Meldungen: englische SDK- und PocketBase-Texte nie, eigene deutsche Texte schon (A42)', async () => {
	const { serverReason, failReason, ownServerText } = await import('../../src/lib/safeSend.js');
	const pb = client();
	const rec = (status, body) => pb.collection('templates').create({ name: 'x' }, { fetch: reply(status, body) }).catch((e) => e);
	const bad = await rec(400, { message: 'Failed to create record.', data: { name: { code: 'validation_required', message: 'Cannot be blank.' } } });
	const forbidden = await rec(403, { message: 'Only superusers can perform this action.', data: {} });
	const plain = await pb.collection('users').update('u1', { coach: {} }, { fetch: reply(400, { message: 'Failed to update record.', data: { coach: { code: 'vault_plain', message: 'Gesundheitsangaben werden nur verschlüsselt gespeichert.' } } }) }).catch((e) => e);
	const consent = await rec(403, { message: 'Ohne deine Einwilligung …', data: { consent: { code: 'consent_required', message: 'Ohne deine Einwilligung speichert die App nichts. Bitte in der App einwilligen.' } } });
	const own = await pb.send('/api/hr/key', { method: 'POST', fetch: reply(429, { message: 'Zu viele Anfragen.' }) }).catch((e) => e);
	assert.equal(failReason(bad), 'Der Server hat die Eingabe nicht angenommen. Angaben prüfen und noch einmal versuchen.');
	assert.equal(failReason(forbidden), 'Mit deinem Konto geht das nicht. Stimmt das nicht, einmal ab- und wieder anmelden.');
	assert.equal(failReason(plain), 'Gesundheitsangaben werden nur verschlüsselt gespeichert.');
	assert.match(failReason(consent), /^Ohne deine Einwilligung speichert/);
	assert.equal(ownServerText(own), 'Zu viele Anfragen.');
	for (const [s, t] of [[401, /Anmeldung/], [404, /Nicht mehr vorhanden/], [429, /zu viele/], [503, /Server/]]) assert.match(serverReason({ status: s }), t);
	assert.equal(failReason(new Error('Name fehlt')), 'Name fehlt', 'eigene Fehler der App behalten ihren Text');
	// Prüfung A3: Netzfehler des Browsers und Programmfehler nie roh (englisch)
	for (const m of ['Failed to fetch', 'Load failed', 'NetworkError when attempting to fetch resource.']) assert.equal(failReason(new TypeError(m)), 'Keine Verbindung – mit Netz noch einmal versuchen.');
	assert.equal(failReason(Object.assign(new Error('The user aborted a request.'), { name: 'AbortError' })), 'Keine Verbindung – mit Netz noch einmal versuchen.');
	assert.match(failReason(new TypeError("Cannot read properties of undefined (reading 'x')")), /^Unerwarteter Fehler/);
	assert.match(failReason(null), /^Unerwarteter Fehler/);
	// L-S03: englische Fehler der Laufzeit nie im Text („Nichts geändert: Failed to execute 'structuredClone' …“)
	const clone = Object.assign(new Error("Failed to execute 'structuredClone' on 'Window': #<Object> could not be cloned."), { name: 'DataCloneError' });
	assert.match(failReason(clone), /^Unerwarteter Fehler/);
	assert.match(failReason(new RangeError('Invalid array length')), /^Unerwarteter Fehler/);
	if (typeof DOMException !== 'undefined') assert.match(failReason(new DOMException('x could not be cloned.', 'DataCloneError')), /^Unerwarteter Fehler/);
	for (const e of [bad, forbidden]) assert.doesNotMatch(`${failReason(e)} ${actionError(e)}`, /Failed|superusers|Something/);
	// Quelltext: keine Server- bzw. SDK-Meldung mehr direkt in einer sichtbaren Meldung
	const { readFileSync, readdirSync, statSync } = await import('node:fs');
	const { join } = await import('node:path');
	const SRC = new URL('../../src/', import.meta.url).pathname;
	const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : /\.(js|svelte)$/.test(f) ? [join(d, f)] : []));
	const allowed = ['lib/safeSend.js', 'lib/accountApi.js', 'lib/invite.js']; // eigene Go-Routen mit deutschen Texten
	for (const p of walk(SRC)) {
		const rel = p.replace(SRC, '');
		if (allowed.includes(rel)) continue;
		assert.doesNotMatch(readFileSync(p, 'utf8'), /\$\{[^}]*response\?\.message/, rel);
		assert.doesNotMatch(readFileSync(p, 'utf8'), /response\?\.message \|\| e\?\.message/, rel);
	}
});

test('failReason: fehlendes natives Modul (Capacitor) auf Deutsch statt der englischen Meldung (SW-16)', async () => {
	const { failReason, NATIVE_MISSING } = await import('../../src/lib/safeSend.js');
	const e = Object.assign(new Error('"HeartRate" plugin is not implemented on ios'), { code: 'UNIMPLEMENTED' });
	assert.equal(failReason(e), NATIVE_MISSING);
	assert.equal(failReason(Object.assign(new Error('not available'), { code: 'UNAVAILABLE' })), NATIVE_MISSING);
	assert.equal(failReason(new Error('Bluetooth ist aus.')), 'Bluetooth ist aus.', 'eigene deutsche Fehler bleiben');
});
