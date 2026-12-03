import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { withWeight, trend, bodyLog, logWeight } from '../../src/lib/body.js';
import { exNotes, noteFor, setNote, exerciseHistory } from '../../src/lib/exNotes.js';

beforeEach(() => {
	localStorage.clear();
	pb.collection = () => ({ update: async () => { throw new Error('offline'); }, getOne: async () => { throw new Error('offline'); } });
});

test('Gewicht: ein Eintrag je Tag, sortiert, Plausibilität, gerundet', () => {
	let log = withWeight([], 90.04, new Date(2026, 10, 2));
	log = withWeight(log, 89.5, new Date(2026, 10, 30));
	log = withWeight(log, 89.2, new Date(2026, 10, 30));
	log = withWeight(log, 15, new Date(2026, 11, 1));
	assert.deepEqual(log, [{ date: '2026-11-02', kg: 90 }, { date: '2026-11-30', kg: 89.2 }]);
});

test('Trend gegenüber vor 30 Tagen', () => {
	const log = [{ date: '2026-10-20', kg: 91 }, { date: '2026-11-01', kg: 90 }, { date: '2026-11-30', kg: 88.6 }];
	assert.deepEqual(trend(log, 30, new Date(2026, 10, 30)), { from: log[0], to: log[2], diff: -2.4 });
	assert.equal(trend(log.slice(0, 1)), null);
});

test('Offline gespeichert bleibt lokal und „dirty“', async () => {
	logWeight(88, new Date(2026, 11, 1));
	assert.deepEqual(bodyLog.get(), [{ date: '2026-12-01', kg: 88 }]);
	assert.equal(JSON.parse(localStorage.getItem('tl-body_log')).dirty, true);
	const sent = [];
	pb.collection = () => ({ update: async (id, d) => sent.push(d), getOne: async () => ({}) });
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	await bodyLog.sync(); // wartet ggf. den laufenden (offline gescheiterten) Versuch ab
	await bodyLog.sync();
	assert.deepEqual(sent, [{ body_log: [{ date: '2026-12-01', kg: 88 }] }]);
	assert.equal(JSON.parse(localStorage.getItem('tl-body_log')).dirty, false);
});

test('Notizen je Übung: setzen, leeren, gekürzt', () => {
	setNote('bp', '  Sitz Stufe 4  ');
	assert.equal(noteFor('bp'), 'Sitz Stufe 4');
	setNote('bp', ' ');
	assert.equal(noteFor('bp'), '');
	setNote('lz', 'x'.repeat(400));
	assert.equal(noteFor('lz').length, 300);
	assert.deepEqual(Object.keys(exNotes.get()), ['lz']);
});

test('Übungsverlauf: neueste zuerst, nur die Übung, Sätze sortiert', () => {
	const e = (started, sets, pending = false) => ({ started, pending, sets });
	const h = exerciseHistory([
		e('2026-11-20T16:00:00Z', [{ key: 'bp', set_no: 2, kg: 60, reps: 14 }, { key: 'bp', set_no: 1, kg: 60, reps: 15 }]),
		e('2026-11-27T16:00:00Z', [{ key: 'lz', set_no: 1, kg: 35, reps: 13 }]),
		e('2026-11-30T16:00:00Z', [{ key: 'bp', set_no: 1, kg: 62.5, reps: 12 }], true)
	], 'bp');
	assert.equal(h.length, 2);
	assert.equal(h[0].pending, true);
	assert.deepEqual(h[1].sets, [{ kg: 60, reps: 15 }, { kg: 60, reps: 14 }]);
});

test('Während des Hochladens geändert: die neue Fassung geht gleich hinterher', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	const sent = [];
	let release;
	const gate = new Promise((r) => (release = r));
	pb.collection = () => ({ update: async (id, d) => { sent.push(d.body_log.map((e) => e.kg)); if (sent.length === 1) await gate; }, getOne: async () => ({}) });
	logWeight(88, new Date(2026, 11, 1));
	logWeight(87, new Date(2026, 11, 2)); // läuft in den ersten, noch offenen Upload
	release();
	await bodyLog.sync();
	await bodyLog.sync();
	assert.deepEqual(sent.at(-1), [88, 87]);
	assert.equal(bodyLog.pending(), false);
});

test('Abgleich, der nach dem Abmelden fertig wird, schreibt nichts mehr zurück', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	let valid = true;
	Object.defineProperty(pb.authStore, 'isValid', { get: () => valid, configurable: true });
	let answer;
	pb.collection = () => ({ update: async () => {}, getOne: () => new Promise((r) => (answer = r)) });
	const run = bodyLog.sync();
	await new Promise((r) => setTimeout(r, 0));
	localStorage.clear();
	valid = false; // abgemeldet, bevor die Antwort da ist
	answer({ body_log: [{ date: '2026-12-01', kg: 99 }] });
	await run;
	assert.equal(localStorage.getItem('tl-body_log'), null);
});
