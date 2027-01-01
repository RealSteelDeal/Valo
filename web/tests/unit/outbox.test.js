import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { enqueue, flush, readOutbox, readUploaded, recentUploads, updateUploaded, changePending, deletePending, splitOff, onOutbox, FULL_TEXT } from '../../src/lib/outbox.js';
import { loadSeed } from '../helpers/seed.js';
import PocketBase, { BaseAuthStore } from 'pocketbase';
import { guardSend, reachedServer } from '../../src/lib/safeSend.js';

const seed = loadSeed();
let db, failAt, failStatus, lostAt, goneAt, calls, lostError, rejectClient, catalogCalls, catalogDown, moreExercises, onCreate;

function mockApi() {
	pb.collection = (name) => ({
		create: async (d) => {
			calls++;
			onCreate?.(name, d);
			if (calls === failAt) { const e = new Error(failStatus ? 'Something went wrong while processing your request.' : 'Netz weg'); e.status = failStatus; throw e; }
			if (name === 'sessions' && db.sessions.some((s) => s.client_id === d.client_id)) { const e = new Error('unique'); e.status = 400; throw e; }
			if (name === 'sessions' && rejectClient === d.client_id) { const e = new Error('Forbidden'); e.status = 403; throw e; }
			if (name !== 'sessions' && !db.sessions.some((s) => s.id === d.session)) { const e = new Error('Failed to create record.'); e.status = 400; throw e; }
			const r = { id: `${name}_${db[name].length}`, ...d };
			db[name].push(r);
			if (calls === lostAt) throw lostError; // angelegt, aber die Antwort reißt nach dem Status ab
			if (calls === goneAt) { const e = new Error('Netz weg'); e.status = 0; throw e; } // angelegt, Antwort fehlt ganz
			return r;
		},
		getOne: async (id) => {
			const r = db[name].find((x) => x.id === id);
			if (!r) { const e = new Error('Not found'); e.status = 404; throw e; }
			return r;
		},
		getFullList: async ({ filter }) => {
			if (name === 'exercises' || name === 'templates') {
				catalogCalls++;
				if (catalogDown) { const e = new Error('Netz weg'); e.status = 0; throw e; }
				return name === 'exercises' ? [...seed.exercises, ...moreExercises] : seed.templates;
			}
			const id = /session="(.+)"/.exec(filter)[1];
			return db[name].filter((x) => x.session === id).map((x) => ({ ...x }));
		},
		getFirstListItem: async (filter) => {
			const id = /client_id="(.+)"/.exec(filter)[1];
			const r = db.sessions.find((s) => s.client_id === id);
			if (!r) throw new Error('404');
			return r;
		}
	});
}

beforeEach(() => {
	localStorage.clear();
	localStorage.setItem('tl-catalog', JSON.stringify(seed));
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	db = { sessions: [], set_logs: [], cardio_logs: [] };
	failAt = -1;
	failStatus = 0;
	lostAt = -1;
	goneAt = -1;
	rejectClient = '';
	catalogCalls = 0;
	catalogDown = false;
	moreExercises = [];
	onCreate = null;
	calls = 0;
	localStorage.removeItem('tl-owner');
	mockApi();
});

/** Fehler, wie ihn der echte Client (pb.js mit guardSend) bei 200 und abgerissenem Körper wirft. */
async function lostAfterOk() {
	const c = guardSend(new PocketBase('http://127.0.0.1:1', new BaseAuthStore()));
	const cut = () => Promise.reject(new TypeError('network error'));
	try {
		await c.collection('set_logs').create({ kg: 60 }, { fetch: async (url) => ({ url, status: 200, headers: new Headers(), json: cut, text: cut }) });
	} catch (e) {
		return e;
	}
	throw new Error('kein Fehler');
}

const entry = (id) => ({
	client_id: id,
	tplKey: 'gk',
	session: { kind: 'kraft', started: '2026-11-27T18:00:00Z' },
	sets: [
		{ key: 'bp', set_no: 1, kg: 60, reps: 15 },
		{ key: 'bp', set_no: 2, kg: 60, reps: 14 },
		{ key: 'lz', set_no: 1, kg: 35, reps: 13 }
	],
	cardio: [{ phase: 'ausdauer', minutes: 28 }]
});

test('Abbruch mittendrin: Stand bleibt, zweiter Versuch ohne Duplikate', async () => {
	failAt = 3;
	enqueue(entry('a1'));
	await flush();
	assert.equal(readOutbox().length, 1);
	assert.equal(readOutbox()[0].doneSets, 1);
	failAt = -1;
	await flush();
	assert.equal(readOutbox().length, 0);
	assert.equal(db.sessions.length, 1);
	assert.equal(db.set_logs.length, 3);
	assert.equal(db.cardio_logs.length, 1);
});

test('Verknüpft User, Vorlage und Übungen über ihre IDs', async () => {
	enqueue(entry('a2'));
	await flush();
	const s = db.sessions[0];
	assert.equal(s.user, 'u1');
	assert.equal(s.template, seed.templates.find((t) => t.key === 'gk').id);
	assert.equal(db.set_logs[2].exercise, seed.exercises.find((e) => e.key === 'lz').id);
});

test('Schon angelegte Einheit wird über client_id wiederverwendet', async () => {
	db.sessions.push({ id: 'vorhanden', client_id: 'a3' });
	enqueue({ ...entry('a3'), sets: [], cardio: [{ phase: 'ausdauer', minutes: 45 }] });
	// Eintrag eines älteren Stands (ohne `sent`): die Einheit am Server gilt als die eigene, wie bisher
	localStorage.setItem('tl-outbox', JSON.stringify(readOutbox().map(({ sent: _s, ...x }) => x)));
	await flush();
	assert.equal(db.sessions.length, 1);
	assert.equal(db.cardio_logs[0].session, 'vorhanden');
});

test('Ohne gültige Anmeldung wird nichts hochgeladen', async () => {
	Object.defineProperty(pb.authStore, 'isValid', { get: () => false, configurable: true });
	enqueue(entry('a4'));
	await flush();
	assert.equal(readOutbox().length, 1);
	assert.equal(db.sessions.length, 0);
});

test('Routinen: Vorlage per tplId vor tplKey, Titel aus der Vorlage, Sekunden und Rolle werden hochgeladen', async () => {
	const mi = seed.templates.find((t) => t.key === 'mi');
	const gk = seed.templates.find((t) => t.key === 'gk');
	enqueue({
		...entry('r1'),
		tplId: mi.id,
		sets: [{ key: 'plk', set_no: 1, kg: 0, reps: 0, seconds: 45 }, { key: 'bp', set_no: 1, kg: 60, reps: 15 }],
		cardio: [{ phase: 'aufwaermen', role: 'cool', device: 'rad', minutes: 5 }]
	});
	await flush();
	assert.equal(db.sessions[0].template, mi.id);
	assert.equal(db.sessions[0].title, mi.name);
	assert.deepEqual(db.set_logs.map((s) => [s.kg, s.reps, s.seconds]), [[0, 0, 45], [60, 15, 0]]);
	assert.equal(db.cardio_logs[0].role, 'cool');

	// Unbekannte tplId (z. B. gelöschte Routine): zurück auf den Schlüssel, eigener Titel bleibt
	enqueue({ ...entry('r2'), tplId: 'gibtsnicht', session: { ...entry('r2').session, title: 'Mein Tag' } });
	await flush();
	assert.equal(db.sessions[1].template, gk.id);
	assert.equal(db.sessions[1].title, 'Mein Tag');
});

test('Satzart, Versagen und Reserve gehen mit; alter Eintrag ohne Felder: Arbeitssatz ohne Angabe', async () => {
	enqueue({
		...entry('t1'),
		sets: [
			{ key: 'bp', set_no: 1, kg: 30, reps: 10, type: 'warmup' },
			{ key: 'bp', set_no: 2, kg: 60, reps: 12, rpe: 8 },
			{ key: 'bp', set_no: 3, kg: 45, reps: 8, type: 'drop', failure: true, rpe: 10 },
			{ key: 'lz', set_no: 1, kg: 35, reps: 13 }
		]
	});
	await flush();
	assert.deepEqual(db.set_logs.map((s) => [s.set_no, s.type, s.failure, s.rpe]), [[1, 'warmup', false, 0], [2, '', false, 8], [3, 'drop', true, 10], [1, '', false, 0]]);
});

test('newClientId: Startzeit als Ziffern plus Zufall', async () => {
	const { newClientId } = await import('../../src/lib/outbox.js');
	const a = newClientId('2026-11-27T18:05:09.123Z');
	assert.match(a, /^20261127180509-[0-9a-z]{1,4}$/);
	assert.notEqual(a, newClientId('2026-11-27T18:05:09.123Z'));
});

test('Während eines Uploads gespeicherte Einheit geht nicht verloren', async () => {
	// Erster Upload hängt am Anlegen der Einheit; währenddessen kommt eine zweite dazu (Einheit gespeichert, nachgetragen).
	let release;
	const gate = new Promise((r) => (release = r));
	const create = pb.collection;
	pb.collection = (name) => {
		const c = create(name);
		return { ...c, create: async (d) => { if (name === 'sessions' && d.client_id === 'w1') await gate; return c.create(d); } };
	};
	enqueue(entry('w1'));
	const running = flush();
	await Promise.resolve();
	enqueue(entry('w2'));
	release();
	await running;
	assert.deepEqual(db.sessions.map((s) => s.client_id), ['w1', 'w2']);
	assert.equal(db.set_logs.length, 6);
	assert.equal(readOutbox().length, 0);
});

test('Während des Uploads geleerte Outbox (Kontowechsel) wird nicht wiederhergestellt', async () => {
	let release;
	const gate = new Promise((r) => (release = r));
	const create = pb.collection;
	pb.collection = (name) => {
		const c = create(name);
		return { ...c, create: async (d) => { if (name === 'sessions') await gate; return c.create(d); } };
	};
	enqueue(entry('k1'));
	const running = flush();
	await Promise.resolve();
	localStorage.removeItem('tl-outbox');
	release();
	await running;
	assert.equal(localStorage.getItem('tl-outbox'), null);
});

test('plan_trace geht im selben Create mit; alter Eintrag ohne Feld lädt ohne hoch, zu großes fällt weg', async () => {
	const trace = { v: 1, rv: '2026-11-30 10:00:00.000Z', budget: { minutes: 45, from: 61, to: 45 }, skip: ['prep'], swaps: [{ item: 'kraft-bp-0', from: 'bp', to: 'gs' }] };
	enqueue({ ...entry('p1'), session: { ...entry('p1').session, plan_trace: trace } });
	enqueue(entry('p2'));
	enqueue({ ...entry('p3'), session: { ...entry('p3').session, plan_trace: { v: 1, rv: 'x'.repeat(20000) } } });
	await flush();
	assert.equal(readOutbox().length, 0);
	assert.deepEqual(db.sessions[0].plan_trace, trace);
	assert.ok(!('plan_trace' in db.sessions[1]));
	assert.ok(!('plan_trace' in db.sessions[2]));
	assert.equal(db.set_logs.length, 9);
});

test('Gerade hochgeladen: Bearbeiten zieht die Brücke nach, Löschen entfernt sie', async () => {
	enqueue(entry('u1'));
	await flush();
	const [up] = readUploaded();
	assert.equal(up.sessionId, 'sessions_0');
	updateUploaded('sessions_0', (u) => ({ ...u, session: { ...u.session, duration_min: 42 }, sets: u.sets.slice(0, 1) }));
	const [edited] = readUploaded();
	assert.equal(edited.session.duration_min, 42);
	assert.equal(edited.sets.length, 1);
	assert.equal(edited.sessionId, 'sessions_0');
	assert.equal(edited.uploadedAt, up.uploadedAt);
	updateUploaded('andere', null); // fremde ID: nichts
	assert.equal(readUploaded().length, 1);
	updateUploaded('sessions_0', null);
	assert.deepEqual(readUploaded(), []);
	assert.deepEqual(recentUploads(readUploaded(), ''), []);
});

test('Antwort reißt nach 200 ab: Satz bzw. Cardio-Teil gilt als angelegt, ein weiterer Upload legt nichts doppelt an', async () => {
	lostError = await lostAfterOk();
	assert.equal(lostError.status, 0);
	assert.equal(reachedServer(lostError), true);
	for (const at of [3, 5]) { // zweiter Satz bzw. Cardio-Teil
		db = { sessions: [], set_logs: [], cardio_logs: [] };
		calls = 0;
		lostAt = at;
		enqueue(entry(`l${at}`));
		await flush();
		assert.equal(readOutbox().length, 0, `lostAt ${at}`);
		await flush();
		assert.equal(db.sessions.length, 1);
		assert.equal(db.set_logs.length, 3);
		assert.equal(db.cardio_logs.length, 1);
		assert.deepEqual(db.set_logs.map((x) => x.set_no), [1, 2, 1]);
	}
});

test('Antwort reißt nach 200 ab beim Anlegen der Einheit: über client_id gefunden, keine zweite Einheit', async () => {
	lostError = await lostAfterOk();
	lostAt = 1;
	enqueue(entry('l1'));
	await flush();
	assert.equal(readOutbox().length, 0);
	assert.equal(db.sessions.length, 1);
	assert.equal(db.set_logs.length, 3);
	assert.ok(db.set_logs.every((x) => x.session === db.sessions[0].id));
});

test('Ohne Netz (Status 0 ohne Antwort) zählt nichts als angelegt', async () => {
	failAt = 3;
	enqueue(entry('n1'));
	await flush();
	assert.equal(readOutbox()[0].doneSets, 1);
	assert.equal(readOutbox()[0].error, '');
	assert.equal(db.set_logs.length, 1);
});

// Korrektur A3: Der Server legt an, die Antwort fehlt ganz (Status 0, kein reachedServer). Der nächste Versuch zählt am
// Server nach und legt nichts doppelt an; nicht angelegte gehen weiter hoch, auch bei gleichen Sätzen davor.
test('Status 0 nach dem Anlegen: kein Duplikat beim nächsten Versuch', async () => {
	for (const at of [3, 5]) { // zweiter Satz bzw. Cardio-Teil
		db = { sessions: [], set_logs: [], cardio_logs: [] };
		calls = 0;
		goneAt = at;
		enqueue(entry(`g${at}`));
		await flush();
		assert.equal(readOutbox().length, 1, `goneAt ${at}`);
		assert.ok(readOutbox()[0].unsure, 'Stelle gemerkt');
		await flush();
		assert.equal(readOutbox().length, 0);
		assert.equal(db.set_logs.length, 3, `goneAt ${at}`);
		assert.equal(db.cardio_logs.length, 1, `goneAt ${at}`);
	}
	// Zwei gleiche Sätze hintereinander; der zweite kommt nicht am Server an: er geht beim nächsten Versuch hoch
	db = { sessions: [], set_logs: [], cardio_logs: [] };
	calls = 0;
	goneAt = -1;
	failAt = 3;
	const e = entry('g-gleich');
	e.sets[1] = { ...e.sets[0] };
	enqueue(e);
	await flush();
	assert.deepEqual(readOutbox()[0].unsure, { col: 'set_logs', i: 1 });
	await flush();
	assert.equal(readOutbox().length, 0);
	assert.equal(db.set_logs.length, 3);
	assert.equal(db.set_logs.filter((x) => x.set_no === 1 && x.kg === 60).length, 2);
});

test('Server-Fehler: Eintrag bleibt mit Fehler und Status (für den deutschen Text der Hinweisleiste)', async () => {
	failAt = 2;
	failStatus = 503;
	enqueue(entry('s1'));
	await flush();
	const it = readOutbox()[0];
	assert.ok(it.error);
	assert.equal(it.errorStatus, 503);
	// danach ohne Netz: kein Fehler, kein Status
	calls = 0;
	failAt = 1;
	failStatus = 0;
	await flush();
	assert.equal(readOutbox()[0].error, '');
	assert.equal(readOutbox()[0].errorStatus, 0);
});

// Korrektur A4: Die halb hochgeladene Einheit ist am Server gelöscht (anderes Gerät). Der Upload legt sie neu an, statt
// die Warteschlange zu blockieren; ein abgewiesener Eintrag lässt die nächsten hochgehen und sich löschen.
test('Server-Einheit mitten im Upload gelöscht: neu angelegt, Warteschlange läuft weiter', async () => {
	enqueue(entry('h1'));
	enqueue(entry('h2'));
	const items = readOutbox();
	items[0] = { ...items[0], sessionId: 'weg', doneSets: 1 };
	localStorage.setItem('tl-outbox', JSON.stringify(items));
	await flush();
	assert.equal(readOutbox().length, 0);
	assert.deepEqual(db.sessions.map((x) => x.client_id), ['h1', 'h2']);
	assert.equal(db.set_logs.length, 6);
	assert.equal(db.set_logs.filter((x) => x.session === db.sessions[0].id).length, 3);
});

test('Abgewiesene Einheit bleibt mit Fehler stehen, die nächste geht hoch, löschen geht', async () => {
	rejectClient = 'r1';
	enqueue(entry('r1'));
	enqueue(entry('r2'));
	await flush();
	assert.deepEqual(readOutbox().map((x) => [x.client_id, !!x.error, x.errorStatus]), [['r1', true, 403]]);
	assert.deepEqual(db.sessions.map((x) => x.client_id), ['r2']);
	changePending('r1', null);
	assert.deepEqual(readOutbox(), []);
});

// Korrektur A4, Prüfung: Löschen einer teilweise hochgeladenen Einheit während eines Uploads darf die Server-Einheit
// nicht anfassen (der Upload legte sie sonst über 404 neu an); ein danach startender Upload findet den Eintrag nicht mehr.
test('Teilweise hochgeladen löschen: während eines Uploads busy ohne Server-Löschen, danach ohne Neuanlage', async () => {
	enqueue(entry('d1'));
	await flush();
	enqueue(entry('d2'));
	const items = readOutbox();
	items[0] = { ...items[0], sessionId: db.sessions[0].id, doneSets: 1 };
	localStorage.setItem('tl-outbox', JSON.stringify(items));
	db.sessions[0].client_id = 'd2';
	const deleted = [];
	const removeServer = async (id) => { deleted.push(id); db.sessions = db.sessions.filter((x) => x.id !== id); };
	failAt = calls + 1;
	const running = flush(); // läuft, scheitert ohne Netz
	await assert.rejects(deletePending('d2', removeServer), /busy/);
	assert.deepEqual(deleted, [], 'Server-Einheit unberührt');
	await running;
	// Löschen; ein Upload, der währenddessen startet, legt nichts neu an
	let during = null;
	const gone = await deletePending('d2', async (id) => { during = flush(); await removeServer(id); });
	await during;
	assert.equal(gone.client_id, 'd2');
	assert.deepEqual(deleted, ['sessions_0']);
	assert.deepEqual(readOutbox(), []);
	assert.deepEqual(db.sessions, [], 'nichts neu angelegt');
	// Löschen am Server scheitert: Eintrag kommt unverändert zurück
	enqueue(entry('d3'));
	const back = readOutbox();
	back[0] = { ...back[0], sessionId: 'srv', doneSets: 2 };
	localStorage.setItem('tl-outbox', JSON.stringify(back));
	await assert.rejects(deletePending('d3', async () => { throw Object.assign(new Error('Netz weg'), { status: 0 }); }));
	assert.deepEqual(readOutbox(), back);
	// ohne Server-Einheit nur lokal
	enqueue(entry('d4'));
	await deletePending('d4', async () => assert.fail('kein Server-Aufruf'));
	await assert.rejects(deletePending('d4', removeServer), /missing/);
});

// Korrektur A5: Speicher voll. Ablegen meldet es (code 'full'), statt still nichts zu tun; vorher fällt der
// Auswertungs-Cache weg (reiner Cache).
test('Speicher voll: enqueue wirft code full, erst nach Verwerfen von tl-stats', () => {
	const real = localStorage.setItem;
	let room = 0;
	try {
		localStorage.setItem('tl-stats', JSON.stringify({ at: 'x', big: 'y'.repeat(100) }));
		localStorage.setItem = (k, v) => {
			if (k === 'tl-outbox' && localStorage.getItem('tl-stats') !== null && !room) throw new DOMException('voll', 'QuotaExceededError');
			if (k === 'tl-outbox' && room < 0) throw new DOMException('voll', 'QuotaExceededError');
			return real(k, v);
		};
		enqueue(entry('q1')); // tl-stats weg, dann passt es
		assert.equal(localStorage.getItem('tl-stats'), null);
		assert.equal(readOutbox().length, 1);
		room = -1;
		assert.throws(() => enqueue(entry('q2')), (e) => e.code === 'full');
		assert.equal(readOutbox().length, 1);
		assert.match(FULL_TEXT, /Speicher auf dem Gerät voll/);
	} finally {
		localStorage.setItem = real;
	}
});

// Korrektur A12: Einträge eines anderen Kontos (anderer Tab hat gewechselt) gehen nie unter dem angemeldeten hoch.
test('Eintrag eines anderen Kontos bzw. fremder Besitzer: nichts hochgeladen', async () => {
	enqueue(entry('o1'));
	assert.equal(readOutbox()[0].user, 'u1');
	const items = readOutbox();
	items.push({ ...items[0], client_id: 'o2', user: 'u9' });
	localStorage.setItem('tl-outbox', JSON.stringify(items));
	localStorage.setItem('tl-owner', 'u9');
	await flush();
	assert.equal(db.sessions.length, 0); // Gerät gehört noch dem vorigen Konto
	localStorage.setItem('tl-owner', 'u1');
	await flush();
	assert.deepEqual(db.sessions.map((x) => x.client_id), ['o1']);
	assert.deepEqual(readOutbox().map((x) => x.client_id), ['o2']);
});

// Code-Review 23. 12. 2026, Paket A
test('SYNC-01: die Stelle ist vor dem Senden gemerkt; nach einem Neustart mitten in der Anfrage kein doppelter Satz', async () => {
	const seen = [];
	onCreate = (name) => { if (name !== 'sessions') seen.push(readOutbox()[0].unsure); };
	enqueue(entry('s1'));
	await flush();
	assert.deepEqual(seen, [{ col: 'set_logs', i: 0 }, { col: 'set_logs', i: 1 }, { col: 'set_logs', i: 2 }, { col: 'cardio_logs', i: 0 }]);
	assert.equal(readOutbox().length, 0);
	// Stand, wie ihn ein Neustart vorfindet: Satz 2 kam am Server an, die Seite starb vor der Antwort
	const sid = db.sessions[0].id;
	db.set_logs = db.set_logs.slice(0, 2);
	db.cardio_logs = [];
	localStorage.setItem('tl-outbox', JSON.stringify([{ ...entry('s1'), user: 'u1', sessionId: sid, doneSets: 1, doneCardio: 0, error: '', unsure: { col: 'set_logs', i: 1 } }]));
	onCreate = null;
	await flush();
	assert.equal(readOutbox().length, 0);
	assert.deepEqual(db.set_logs.map((x) => [x.set_no, x.reps]), [[1, 15], [2, 14], [1, 13]]);
	assert.equal(db.cardio_logs.length, 1);
});

test('SYNC-01: abgewiesener Satz (4xx) gilt nicht als unklar', async () => {
	failAt = 3;
	failStatus = 400;
	enqueue(entry('s4'));
	await flush();
	assert.equal(readOutbox()[0].unsure, null);
	assert.equal(readOutbox()[0].doneSets, 1);
});

test('SYNC-02: unbekannte Übung holt den Katalog einmal frisch; fehlt sie weiter, bleibt der Eintrag mit Fehler statt Sätze zu streichen', async () => {
	const e = entry('u1');
	e.sets[1] = { key: 'neu_am_anderen_geraet', set_no: 1, kg: 20, reps: 10 };
	enqueue(e);
	enqueue(entry('u2'));
	await flush();
	assert.equal(catalogCalls, 2, 'Übungen und Vorlagen je einmal');
	assert.deepEqual(readOutbox().map((x) => [x.client_id, x.errorStatus, x.errorCode]), [['u1', 422, 'exercise']]);
	assert.equal(db.sessions.length, 1, 'keine halbe Einheit am Server, die nächste geht hoch');
	assert.equal(db.set_logs.length, 3);
	// der frische Katalog kennt sie: alles geht hoch
	moreExercises = [{ id: 'exneu', key: 'neu_am_anderen_geraet', name: 'Neu', kind: 'kraft' }];
	await flush();
	assert.equal(catalogCalls, 2, 'gleich danach nicht noch einmal');
	await flush({ fresh: true });
	assert.equal(readOutbox().length, 0);
	assert.equal(db.set_logs.filter((x) => x.exercise === 'exneu').length, 1);
	assert.equal(db.set_logs.length, 6);
});

test('SYNC-02: Katalog-Cache unlesbar und kein Netz: nichts hochgeladen, nichts verworfen', async () => {
	localStorage.setItem('tl-catalog', '{}');
	catalogDown = true;
	enqueue(entry('k1'));
	await flush();
	assert.equal(db.sessions.length, 0);
	assert.equal(readOutbox().length, 1);
	assert.equal(readOutbox()[0].error, '');
	catalogDown = false;
	await flush();
	assert.equal(readOutbox().length, 0);
	assert.equal(db.set_logs.length, 3);
});

test('SYNC-07: dieselbe client_id noch einmal ablegen ersetzt den wartenden Eintrag', () => {
	enqueue(entry('d1'));
	enqueue({ ...entry('d1'), session: { kind: 'kraft', started: '2026-11-27T18:00:00Z', notes: 'zweiter Versuch' } });
	assert.equal(readOutbox().length, 1);
	assert.equal(readOutbox()[0].session.notes, 'zweiter Versuch');
});

test('SYNC-03: hält ein anderer Tab die Sperre, lädt dieser nichts hoch', async () => {
	const desc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
	const asked = [];
	Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, locks: { request: async (name, opts, fn) => { asked.push([name, opts.ifAvailable]); return fn(null); } } }, configurable: true });
	try {
		enqueue(entry('l1'));
		await flush();
		assert.deepEqual(asked, [['tl-outbox', true]]);
		assert.equal(db.sessions.length, 0);
		assert.equal(readOutbox().length, 1);
	} finally {
		if (desc) Object.defineProperty(globalThis, 'navigator', desc);
		else delete globalThis.navigator;
	}
});

test('SYNC-07: nach dem vollständigen Hochladen legt ein zweites Ablegen derselben client_id nichts mehr an', async () => {
	enqueue(entry('d2'));
	await flush();
	const sets = db.set_logs.length;
	assert.equal(readOutbox().length, 0);
	enqueue(entry('d2'));
	assert.equal(readOutbox().length, 0, 'schon am Server');
	await flush();
	assert.equal(db.set_logs.length, sets);
});

test('SYNC-03: lehnt der Browser die Sperre ab, lädt der Tab wie ohne Web Locks hoch', async () => {
	const desc = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
	Object.defineProperty(globalThis, 'navigator', { value: { onLine: true, locks: { request: async () => { throw new DOMException('x', 'InvalidStateError'); } } }, configurable: true });
	try {
		enqueue(entry('l2'));
		await flush();
		assert.equal(readOutbox().length, 0);
	} finally {
		if (desc) Object.defineProperty(globalThis, 'navigator', desc);
		else delete globalThis.navigator;
	}
});

/** Einheit, wie sie das andere Gerät vollständig hochgeladen hat (gleicher Inhalt wie `entry`). */
function otherUploaded(id, { sets = entry(id).sets, created } = {}) {
	const ex = Object.fromEntries(seed.exercises.map((e) => [e.key, e.id]));
	db.sessions.push({ id: 'vomAnderen', client_id: id, ...(created ? { created } : {}) });
	sets.forEach((s, i) => db.set_logs.push({ id: `o${i}`, session: 'vomAnderen', exercise: ex[s.key], set_no: s.set_no, kg: s.kg, reps: s.reps, seconds: 0, type: '' }));
	db.cardio_logs.push({ id: 'oc', session: 'vomAnderen', phase: 'ausdauer', minutes: 28 });
}

test('Zwei Geräte, eine Kennung: steht am Server dieselbe Einheit, lädt dieses Gerät nichts doppelt hoch', async () => {
	otherUploaded('z1');
	enqueue(entry('z1'));
	await flush();
	assert.equal(db.sessions.length, 1);
	assert.equal(db.set_logs.length, 3);
	assert.equal(db.cardio_logs.length, 1);
	assert.equal(readOutbox().length, 0);
	assert.equal(readUploaded()[0].sessionId, 'vomAnderen');
});

test('Zwei Geräte, eine Kennung: weicht die eigene Fassung ab, geht sie als zweite Einheit unter neuer Kennung hoch', async () => {
	otherUploaded('z5');
	enqueue({ ...entry('z5'), sets: [...entry('z5').sets, { key: 'lz', set_no: 2, kg: 35, reps: 12 }] });
	await flush();
	assert.equal(db.sessions.length, 2);
	assert.notEqual(db.sessions[1].client_id, 'z5');
	assert.equal(db.set_logs.filter((s) => s.session === db.sessions[1].id).length, 4);
	assert.equal(db.set_logs.filter((s) => s.session === 'vomAnderen').length, 3);
	assert.equal(readOutbox().length, 0);
	assert.equal(splitOff('z5'), true); // Bearbeiten unter der alten Kennung trifft nicht die Einheit des anderen Geräts
	assert.equal(splitOff('z1'), false);
});

test('Zwei Geräte, eine Kennung: reißt der Vergleich ab, bleibt der Eintrag „nie gesendet“ und füllt nicht die fremde Einheit', async () => {
	db.sessions.push({ id: 'vomAnderen', client_id: 'z7', created: '2026-01-01 00:00:00.000Z' }); // angelegt, noch ohne Sätze
	enqueue(entry('z7'));
	const real = pb.collection;
	pb.collection = (name) => {
		const c = real(name);
		return name === 'set_logs' ? { ...c, getFullList: async () => { const e = new Error('Netz weg'); e.status = 0; throw e; } } : c;
	};
	await flush();
	pb.collection = real;
	assert.equal(readOutbox()[0].sent, false);
	assert.equal(db.set_logs.length, 0);
	await flush(); // andere Einheit alt und leer: eigene Fassung als zweite Einheit
	assert.equal(db.sessions.length, 2);
	assert.equal(db.set_logs.filter((x) => x.session === 'vomAnderen').length, 0);
	assert.equal(db.set_logs.length, 3);
});

test('Zwei Geräte, eine Kennung: jüngster Satz des anderen Geräts ist frisch, also warten, auch wenn die Einheit älter ist', async () => {
	otherUploaded('z8', { sets: entry('z8').sets.slice(0, 1), created: '2026-01-01 00:00:00.000Z' });
	db.set_logs[0].created = new Date().toISOString().replace('T', ' ');
	enqueue(entry('z8'));
	await flush();
	assert.equal(db.sessions.length, 1);
	assert.equal(readOutbox().length, 1);
});

test('Zwei Geräte, eine Kennung: frisch angelegt und erst ein Teil am Server heißt warten, später gilt der Unterschied', async () => {
	otherUploaded('z6', { sets: entry('z6').sets.slice(0, 1), created: new Date().toISOString().replace('T', ' ') });
	enqueue(entry('z6'));
	await flush();
	assert.equal(db.sessions.length, 1);
	assert.equal(readOutbox().length, 1);
	assert.equal(readOutbox()[0].sent, false);
	db.sessions[0].created = '2026-01-01 00:00:00.000Z';
	await flush();
	assert.equal(db.sessions.length, 2);
	assert.equal(readOutbox().length, 0);
});

test('Zwei Geräte, eine Kennung: eigener erster Versuch ohne Antwort, Einheit am Server ohne Sätze gilt als eigene', async () => {
	enqueue(entry('z2'));
	goneAt = 1; // Einheit angelegt, Antwort fehlt ganz
	await flush();
	assert.equal(readOutbox()[0].sent, true);
	assert.equal(readOutbox()[0].sessionId, null);
	await flush();
	assert.equal(db.sessions.length, 1);
	assert.equal(db.set_logs.length, 3);
	assert.equal(readOutbox().length, 0);
});

test('Zwei Geräte, eine Kennung: eigener Versuch ohne Antwort, inzwischen hat das andere Gerät dieselbe Einheit hochgeladen', async () => {
	enqueue(entry('z3'));
	failAt = 1; // Netz weg vor dem Anlegen
	await flush();
	assert.equal(readOutbox()[0].sent, true);
	otherUploaded('z3');
	await flush();
	assert.equal(db.sessions.length, 1);
	assert.equal(db.set_logs.length, 3);
	assert.equal(readOutbox().length, 0);
});

test('Eigenes Anlegen ohne Antwort, dann abgewiesen: gesendet bleibt gesendet, die eigene Einheit bekommt ihre Sätze', async () => {
	enqueue(entry('z4'));
	goneAt = 1; // angelegt, Antwort fehlt
	await flush();
	failAt = 2; failStatus = 503; // nächster Versuch: Server-Fehler
	await flush();
	assert.equal(readOutbox()[0].sent, true);
	// zweiter Tipp auf „Speichern“ bzw. Rückgängig nach dem Löschen legt denselben Eintrag neu ab
	enqueue(entry('z4'));
	assert.equal(readOutbox()[0].sent, true);
	changePending('z4', null);
	enqueue({ ...entry('z4'), sent: true });
	assert.equal(readOutbox()[0].sent, true);
	await flush();
	assert.equal(db.sessions.length, 1);
	assert.equal(db.set_logs.length, 3);
	assert.equal(readOutbox().length, 0);
});

test('SYNC-06: storeQuiet meldet vollen Speicher je Schlüssel einmal, nach einem Erfolg wieder', async () => {
	const { storeQuiet, onStorageFull, fullTextFor, LIVE_FULL_TEXT } = await import('../../src/lib/storage.js');
	const seen = [];
	const off = onStorageFull((k) => seen.push(k));
	const real = localStorage.setItem;
	let full = true;
	localStorage.setItem = function (k, v) { if (full) throw new Error('QuotaExceededError'); return real.call(this, k, v); };
	try {
		assert.equal(storeQuiet('tl-live', '{}'), false);
		assert.equal(storeQuiet('tl-live', '{}'), false);
		assert.equal(storeQuiet('tl-coach', '{}'), false);
		assert.deepEqual(seen, ['tl-live', 'tl-coach']);
		full = false;
		assert.equal(storeQuiet('tl-live', '{}'), true);
		full = true;
		storeQuiet('tl-live', '{}');
		assert.deepEqual(seen, ['tl-live', 'tl-coach', 'tl-live']);
		// Seite mit eigenem Platz (Einheit) hat Vorrang vor dem Layout
		const page = [];
		const offPage = onStorageFull((k) => page.push(k), { page: true });
		storeQuiet('tl-x', '{}');
		offPage();
		assert.deepEqual(page, ['tl-x']);
		assert.equal(seen.includes('tl-x'), false);
	} finally { localStorage.setItem = real; off(); }
	assert.equal(fullTextFor('tl-live'), LIVE_FULL_TEXT);
	assert.equal(fullTextFor('tl-coach'), FULL_TEXT);
	assert.doesNotMatch(LIVE_FULL_TEXT, /!/);
});

test('SYNC-14: der Fortschritt je Satz ruft keine Zuhörer, Anlegen und Ende schon', async () => {
	enqueue(entry('leise'));
	let told = 0;
	const off = onOutbox(() => told++);
	await flush();
	off();
	assert.equal(readOutbox().length, 0);
	assert.equal(db.set_logs.length, 3);
	// gesendet gemerkt, am Server angelegt, fertig; früher dazu zwei Rufe je Satz und Ausdauer-Teil
	assert.ok(told <= 3, `${told} Rufe`);
});
