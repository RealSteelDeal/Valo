// Code-Review 23. 12. 2026 (TEST-08): `liveSync.svelte.js` (laufende Einheit zwischen Geräten) hatte nur vier
// E2E-Tests. Hier gegen einen kleinen Nachbau von `/api/live` (wie die Go-Route: ein Stand je Konto mit Version).
import test from 'node:test';
import assert from 'node:assert/strict';
import { loadSvelteModule } from '../helpers/svelteModule.js';
import { pb } from '../../src/lib/pb.js';

const mem = new Map();
globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k), clear: () => mem.clear() };

const UID = 'u1u1u1u1u1u1u1u';
Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
Object.defineProperty(pb.authStore, 'record', { get: () => ({ id: UID, created: '2026-01-01 00:00:00.000Z', onboarding: { v: 1 } }), configurable: true });

let server, calls, fail;
const cur = () => ({ sid: '', rev: 0, state: null, ended: [], device: '', updated: '', ...server });
const err = (status, response = {}) => Object.assign(new Error('x'), { status, response });
pb.send = async (path, { method, body } = {}) => {
	calls.push([method, path, body?.sid, body?.base]);
	const f = fail?.(method, path, body);
	if (f) throw f;
	const c = cur();
	if (method === 'GET') return c;
	if (path === '/api/live/end') {
		server = { ...c, ended: [...c.ended, body.sid], state: c.sid === body.sid ? null : c.state, rev: c.rev + 1, lastEnd: { sid: body.sid, device: body.device, saved: body.saved, at: body.at } };
		return { rev: server.rev };
	}
	if (c.ended.includes(body.sid)) throw err(409, { code: 'live_ended', current: c });
	if (c.rev !== body.base) throw err(409, { code: 'live_conflict', current: c });
	server = { ...c, sid: body.sid, rev: c.rev + 1, state: body.state, device: body.device || '', updated: '2026-12-01 10:00:00.000Z' };
	return { rev: server.rev };
};

const liveMod = await loadSvelteModule(new URL('../../src/lib/live.svelte.js', import.meta.url));
const sync = await loadSvelteModule(new URL('../../src/lib/liveSync.svelte.js', import.meta.url));
const { live, persist, discardSession, replaceLive } = liveMod;
const meta = () => JSON.parse(mem.get(sync.SYNC_KEY) || '{}');
// Startzeit „jetzt“: Eine ältere fremde Einheit übernimmt ein Gerät nicht mehr von selbst (ADOPT_MAX_MS)
const session = (sid, extra = {}) => ({ sid, tplKey: 'gk', startedAt: new Date().toISOString(), plan: { blocks: [] }, skip: {}, clock: { acc: 0, since: 1 }, inputs: {}, sets: {}, checks: {}, timers: {}, rest: null, fin: { shoulder: null, note: '', cardio: '', device: '' }, ...extra });

async function reset() {
	await sync.syncLive();
	replaceLive(null);
	mem.clear();
	server = {};
	calls = [];
	fail = null;
	sync.liveSync.conflict = null;
	sync.liveSync.endedElsewhere = null;
}
// Änderung melden und den Abgleich sofort laufen lassen (ohne die 1,5 s Wartezeit)
const change = async () => { persist(); await sync.syncLive(); };

test('erste Änderung lädt die Einheit hoch; die Version merkt sich das Gerät', async () => {
	await reset();
	replaceLive(session('20261201100000-aaaa'));
	await change();
	assert.deepEqual(calls.map((c) => c.slice(0, 2)), [['GET', '/api/live'], ['PUT', '/api/live']]);
	assert.equal(server.sid, '20261201100000-aaaa');
	assert.equal(meta().rev, 1);
	assert.equal(meta().dirty, false);
	assert.equal(meta().pending, null);
	// nächste Änderung baut auf Version 1 auf
	live.s.fin.note = 'x';
	calls = [];
	await change();
	assert.deepEqual(calls.at(-1), ['PUT', '/api/live', '20261201100000-aaaa', 1]);
	assert.equal(server.state.fin.note, 'x');
});

test('ohne eigene Einheit übernimmt das Gerät den Stand vom Server und meldet ihn nicht zurück', async () => {
	await reset();
	server = { sid: 's-remote', rev: 4, state: session('s-remote', { fin: { shoulder: null, note: 'vom Handy', cardio: '', device: '' } }), device: 'iPhone' };
	await sync.syncLive();
	assert.equal(live.s.sid, 's-remote');
	assert.equal(live.s.fin.note, 'vom Handy');
	assert.equal(meta().rev, 4);
	assert.deepEqual(calls.map((c) => c[0]), ['GET']);
	assert.equal(sync.liveSync.from.device, 'iPhone');
});

test('409 beim Hochladen: beide Stände werden zusammengeführt und noch einmal hochgeladen', async () => {
	await reset();
	replaceLive(session('s1'));
	await change();
	// anderes Gerät trägt einen Satz ein
	server = { ...server, rev: 2, state: { ...server.state, sets: { bp: [{ kg: 60, reps: 12 }] } }, device: 'iPad' };
	live.s.fin.note = 'meine Notiz';
	// der GET sieht noch den alten Stand, erst der PUT trifft auf die neue Version
	let first = true;
	const real = cur;
	fail = (method) => {
		if (method === 'PUT' && first) { first = false; return err(409, { code: 'live_conflict', current: real() }); }
		return null;
	};
	await change();
	assert.deepEqual(live.s.sets.bp, [{ kg: 60, reps: 12 }], 'Satz des anderen Geräts übernommen');
	assert.equal(live.s.fin.note, 'meine Notiz');
	assert.equal(server.state.fin.note, 'meine Notiz', 'zusammengeführter Stand am Server');
	assert.equal(sync.liveSync.conflict, null);
});

test('kein Netz: nichts geht verloren, der wartende Stand bleibt und geht beim nächsten Abgleich hoch', async () => {
	await reset();
	replaceLive(session('s2'));
	fail = () => err(0);
	await change();
	assert.equal(server.sid, undefined);
	assert.equal(meta().dirty, true);
	assert.equal(JSON.parse(mem.get('tl-live')).sid, 's2');
	fail = null;
	await sync.syncLive();
	assert.equal(server.sid, 's2');
	assert.equal(meta().dirty, false);
});

test('zu groß (413): diese Einheit lädt nicht weiter hoch, läuft auf dem Gerät aber weiter', async () => {
	await reset();
	replaceLive(session('s3'));
	fail = (method) => (method === 'PUT' ? err(413) : null);
	await change();
	assert.equal(meta().blocked, 's3');
	calls = [];
	live.s.fin.note = 'weiter';
	await change();
	assert.equal(calls.filter((c) => c[0] === 'PUT').length, 0);
	assert.equal(JSON.parse(mem.get('tl-live')).fin.note, 'weiter');
});

test('Beenden: meldet Kennung, Version und „gespeichert“; ohne Netz bleibt die Meldung liegen und wird nachgeholt', async () => {
	await reset();
	replaceLive(session('s4'));
	await change();
	fail = (method, path) => (path === '/api/live/end' ? err(0) : null);
	discardSession({ saved: true });
	await sync.syncLive();
	assert.equal(live.s, null);
	assert.deepEqual(meta().ended, ['s4']);
	assert.equal(server.state.sid, 's4', 'am Server noch offen');
	fail = null;
	await sync.syncLive();
	assert.deepEqual(meta().ended, []);
	assert.equal(server.state, null);
	assert.equal(server.lastEnd.saved, true);
	// die beendete Einheit kommt nicht vom Server zurück
	assert.equal(live.s, null);
});

test('auf einem anderen Gerät beendet: die Einheit endet hier mit Gerät und „gespeichert“', async () => {
	await reset();
	replaceLive(session('s5'));
	await change();
	server = { ...server, state: null, rev: 2, ended: ['s5'], lastEnd: { sid: 's5', device: 'iPhone', saved: true, at: '2026-12-01T11:00:00.000Z' } };
	await sync.syncLive();
	assert.equal(live.s, null);
	assert.equal(sync.liveSync.endedElsewhere.device, 'iPhone');
	assert.equal(sync.liveSync.endedElsewhere.saved, true);
});

// SYNC-15: die Fälle, die bisher kein Test erreichte
test('verlorene Antwort: der Server hat den Stand schon (gleiche `wid`), kein zweites Hochladen und kein Konflikt', async () => {
	await reset();
	replaceLive(session('s6'));
	// der PUT kommt an, die Antwort nicht
	fail = (method, path, body) => {
		if (method !== 'PUT') return null;
		server = { ...cur(), sid: body.sid, rev: cur().rev + 1, state: body.state, wid: body.wid, device: body.device };
		return err(0);
	};
	await change();
	assert.equal(server.rev, 1);
	assert.ok(meta().pending?.wid, 'Absicht bleibt gemerkt');
	fail = null;
	calls = [];
	await sync.syncLive();
	assert.deepEqual(calls.map((c) => c[0]), ['GET'], 'nur gelesen');
	assert.equal(meta().rev, 1);
	assert.equal(meta().pending, null);
	assert.equal(meta().dirty, false);
	assert.equal(sync.liveSync.conflict, null);
});

test('woanders beendet, hier aber weiter eingetragen: Rückfrage; „behalten“ macht daraus eine zweite Einheit mit neuer Kennung', async () => {
	await reset();
	replaceLive(session('s7'));
	await change();
	live.s.sets = { bp: [{ kg: 60, reps: 12 }] };
	persist();
	server = { ...server, state: null, rev: 2, ended: ['s7'] };
	await sync.syncLive();
	assert.equal(sync.liveSync.conflict?.kind, 'ended');
	assert.equal(live.s.sid, 's7', 'bis zur Antwort bleibt alles stehen');
	await sync.resolveConflict('local');
	assert.notEqual(live.s.sid, 's7');
	assert.deepEqual(live.s.sets.bp, [{ kg: 60, reps: 12 }]);
	assert.equal(server.sid, live.s.sid, 'als neue Einheit am Server');
	assert.equal(sync.liveSync.conflict, null);
});

test('woanders beendet: „verwerfen“ leert die Einheit hier', async () => {
	await reset();
	replaceLive(session('s8'));
	await change();
	live.s.fin.note = 'noch etwas';
	persist();
	server = { ...server, state: null, rev: 2, ended: ['s8'] };
	await sync.syncLive();
	await sync.resolveConflict('remote');
	assert.equal(live.s, null);
	assert.equal(mem.has('tl-live'), false);
});

test('zwei verschiedene Einheiten: Rückfrage; „die andere fortsetzen“ übernimmt sie und beendet die eigene am Server', async () => {
	await reset();
	replaceLive(session('s9'));
	server = { sid: 's-other', rev: 3, state: session('s-other'), device: 'iPad' };
	await change();
	assert.equal(sync.liveSync.conflict?.kind, 'other');
	await sync.resolveConflict('remote');
	assert.equal(live.s.sid, 's-other');
	assert.ok(calls.some((c) => c[1] === '/api/live/end' && c[2] === 's9'), 'eigene Einheit als beendet gemeldet');
});

test('Kontowechsel: Der Speicher ist geleert, die Einheit des vorigen Kontos im Speicher der Seite geht nicht hoch', async () => {
	await reset();
	replaceLive(session('s10'));
	mem.delete('tl-live'); // account.js hat den Speicher geleert
	calls = [];
	await sync.syncLive();
	assert.deepEqual(calls, []);
	// fremder Besitzer des Geräts: ebenfalls nichts
	replaceLive(session('s10'));
	mem.set('tl-owner', 'anderesKonto123');
	await sync.syncLive();
	assert.deepEqual(calls, []);
});

test('Verlassen: flushLiveNow sendet Wartendes sofort und ohne vorheriges Holen', async () => {
	await reset();
	replaceLive(session('s11'));
	await change();
	live.s.fin.note = 'vor dem Schließen';
	persist();
	calls = [];
	sync.flushLiveNow();
	await sync.syncLive();
	assert.deepEqual(calls[0].slice(0, 2), ['PUT', '/api/live']);
	assert.equal(server.state.fin.note, 'vor dem Schließen');
});
