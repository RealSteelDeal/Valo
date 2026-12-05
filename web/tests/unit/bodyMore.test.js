import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pb } from '../../src/lib/pb.js';
import { bodyMore, validMore, validGoal, mergeMore, goalUpdate, syncGoalStart, markSeen } from '../../src/lib/bodyMore.js';
import { bodyCsv } from '../../src/lib/body.js';
import { DEVICE_KEYS, clearAccountData } from '../../src/lib/account.js';

// Zwischenziele (P4-4): Start und gesehene Zwischenziele in users.body_more.goal (Konzept koerper-p4.md 3.3).

const src = (p) => readFile(new URL(`../../src/${p}`, import.meta.url), 'utf8');

beforeEach(() => {
	localStorage.clear();
	pb.collection = () => ({ update: async () => { throw new Error('offline'); }, getOne: async () => { throw new Error('offline'); } });
});

const G = { kg: 76, start: 82.4, from: '2026-12-05', seen: [] };

test('validMore: Grundform, goal geprüft, eigene Messwerte und unbekannte Schlüssel bleiben (P4-3)', () => {
	assert.deepEqual(validMore(null), { v: 1, defs: [], hide: [], log: [] });
	assert.deepEqual(validMore([]), { v: 1, defs: [], hide: [], log: [] });
	const later = { v: 1, defs: [{ key: 'uabc123', label: 'Wade', unit: 'cm', min: 20, max: 60 }], hide: ['chest'], log: [{ date: '2026-12-01', v: { uabc123: 38 } }], neu: 1, goal: G };
	assert.deepEqual(validMore(later), later);
	assert.equal(validMore({ goal: { ...G, kg: 10 } }).goal, undefined, 'Ziel außerhalb 30–250 kg');
	assert.equal(validMore({ goal: { ...G, from: '5.12.2026' } }).goal, undefined);
	assert.equal(validMore({ goal: { ...G, start: '82' } }).goal, undefined);
	assert.deepEqual(validGoal({ ...G, seen: [80, 80, 'x', 78.123] }).seen, [80, 78.12]);
	assert.deepEqual(validGoal({ kg: 76, start: 82.4, from: '2026-12-05' }).seen, []);
});

test('goalUpdate: neues Ziel = neuer Start aus Ø 7 Tage, gleiches Ziel behält ihn, ohne Ziel entfällt goal', () => {
	const log = [{ date: '2026-12-01', kg: 83 }, { date: '2026-12-04', kg: 82 }];
	const now = new Date(2026, 11, 5, 9);
	assert.deepEqual(goalUpdate(null, { goalKg: 76, log, profileKg: 90, now }), { kg: 76, start: 82.5, from: '2026-12-05', seen: [] });
	assert.equal(goalUpdate(G, { goalKg: 76, log, now }), undefined, 'gleiches Ziel: nichts schreiben');
	// Abweichung: anderes Gerät, älterer Client oder Onboarding hat das Ziel geändert
	assert.deepEqual(goalUpdate({ ...G, seen: [80] }, { goalKg: 74, log, now }), { kg: 74, start: 82.5, from: '2026-12-05', seen: [] });
	assert.equal(goalUpdate(G, { goalKg: null, log, now }), null, 'Ziel gelöscht: goal entfällt');
	assert.equal(goalUpdate(null, { goalKg: null, log, now }), undefined);
	// ohne Gewichtseintrag das Profilgewicht, ohne beides wartet es
	assert.equal(goalUpdate(null, { goalKg: 76, log: [], profileKg: 84, now }).start, 84);
	assert.equal(goalUpdate(null, { goalKg: 76, log: [], profileKg: null, now }), undefined);
	assert.equal(goalUpdate(G, { goalKg: 70, log: [], profileKg: null, now }), null, 'alter Start zu anderem Ziel fällt weg');
});

test('syncGoalStart und markSeen: lokal zuerst, offline gemerkt, gesehen nur einmal', () => {
	const log = [{ date: '2026-12-04', kg: 82.4 }];
	assert.equal(syncGoalStart({ goalKg: 76, log, now: new Date(2026, 11, 5) }), true);
	assert.deepEqual(bodyMore.get().goal, { kg: 76, start: 82.4, from: '2026-12-05', seen: [] });
	assert.equal(bodyMore.pending(), true);
	assert.equal(syncGoalStart({ goalKg: 76, log, now: new Date(2026, 11, 9) }), false, 'zweiter Aufruf ändert nichts');
	markSeen([80]);
	markSeen([80]);
	assert.deepEqual(bodyMore.get().goal.seen, [80]);
	assert.equal(syncGoalStart({ goalKg: null, log }), true);
	assert.equal(bodyMore.get().goal, undefined);
});

test('mergeMore: goal vom Gerät mit Änderung, sonst Serverstand; eigene Messwerte des Servers bleiben', () => {
	const base = validMore({ goal: G });
	const local = validMore({ goal: { ...G, seen: [80] } });
	const server = validMore({ defs: [{ key: 'u1', label: 'Wade' }], log: [{ date: '2026-12-02', v: { u1: 38 } }], goal: G });
	const out = mergeMore(base, local, server);
	assert.deepEqual(out.goal.seen, [80]);
	assert.deepEqual(out.defs, server.defs, 'P4-3-Daten eines anderen Geräts gehen nicht verloren');
	assert.deepEqual(out.log, server.log);
	// hier unverändert: Server gewinnt (anderes Gerät hat ein neues Ziel gesetzt)
	const other = validMore({ goal: { kg: 74, start: 81, from: '2026-12-06', seen: [] } });
	assert.deepEqual(mergeMore(base, base, other).goal, other.goal);
	// beide haben zum selben Start Verschiedenes gesehen: zusammen
	const both = mergeMore(base, local, validMore({ goal: { ...G, seen: [78] } }));
	assert.deepEqual([...both.goal.seen].sort(), [78, 80]);
	// hier entfernt (Ziel gelöscht): entfällt
	assert.equal(mergeMore(base, validMore({}), server).goal, undefined);
});

test('Abgleich: hochgeladen wird zusammengeführt, ohne Messwerte des Servers zu verlieren', async () => {
	pb.authStore.save('t', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users' });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	const server = { body_more: { v: 1, defs: [{ key: 'u1', label: 'Wade' }], hide: [], log: [] } };
	const sent = [];
	pb.collection = () => ({
		getOne: async () => server,
		update: async (_id, d) => { sent.push(d); Object.assign(server, d); return server; }
	});
	syncGoalStart({ goalKg: 76, log: [{ date: '2026-12-04', kg: 82 }], now: new Date(2026, 11, 5) });
	await bodyMore.sync();
	assert.equal(sent.length, 1);
	assert.deepEqual(sent[0].body_more.defs, [{ key: 'u1', label: 'Wade' }]);
	assert.deepEqual(sent[0].body_more.goal, { kg: 76, start: 82, from: '2026-12-05', seen: [] });
	assert.equal(bodyMore.pending(), false);
	delete pb.authStore.isValid;
	pb.authStore.clear();
});

test('Kontodaten, Seiteneffekt-Import im Layout, nie in Mitteilungen, CSV, Health oder Push', async () => {
	assert.equal(DEVICE_KEYS.has('tl-body_more'), false);
	localStorage.setItem('tl-body_more', JSON.stringify({ value: { goal: G }, dirty: true }));
	clearAccountData();
	assert.equal(localStorage.getItem('tl-body_more'), null);
	assert.match(await src('routes/+layout.svelte'), /import '\$lib\/bodyMore';/);
	for (const f of ['lib/push.js', 'lib/localNotify.js', 'lib/health.js', 'lib/stats.js', 'service-worker.js']) {
		const s = await src(f);
		for (const word of ['body_more', 'bodyMore', 'milestone', 'Zwischenziel']) assert.equal(s.includes(word), false, `${f} enthält ${word}`);
	}
	const csv = bodyCsv([{ date: '2026-12-01', kg: 82 }]);
	assert.equal(/Zwischenziel|Start|goal/i.test(csv), false);
});
