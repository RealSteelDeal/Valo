import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { pb } from '../../src/lib/pb.js';
import { validWeigh, weighHint, weighDaysText, weighNotifications, WEIGH_DEFAULT } from '../../src/lib/weighRemind.js';
import { weighMessage, TEXTS } from '../../src/lib/notifyText.js';
import { enableLocal, refreshLocalPlan } from '../../src/lib/localNotify.js';

let pending;
beforeEach(() => {
	localStorage.clear();
	pending = new Map();
	globalThis.__tlLocalNotify = {
		requestPermissions: async () => ({ display: 'granted' }),
		checkPermissions: async () => ({ display: 'granted' }),
		schedule: async ({ notifications }) => { for (const n of notifications) pending.set(n.id, n); },
		cancel: async ({ notifications }) => { for (const n of notifications) pending.delete(n.id); },
		getPending: async () => ({ notifications: [...pending.values()].map((n) => ({ id: n.id })) }),
		addListener: async () => ({ remove() {} })
	};
	globalThis.Capacitor = { isNativePlatform: () => true };
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	pb.collection = () => ({ getFullList: async () => { throw new Error('offline'); }, update: async () => { throw new Error('offline'); } });
});

test('L-W04: Werte tolerant wie ParseWeigh in Go, Vorgabe aus mit Mo · Mi · Fr um 07:00', () => {
	assert.deepEqual(validWeigh(null), WEIGH_DEFAULT);
	assert.deepEqual(validWeigh({ on: true }), { on: true, days: [1, 3, 5], time: '07:00' });
	assert.deepEqual(validWeigh({ on: 'ja', days: [0, 6, 6, 7, '1', 1.5], time: '7:00' }), { on: false, days: [0, 6], time: '07:00' });
	assert.deepEqual(validWeigh({ on: true, days: [], time: '21:30' }), { on: true, days: [], time: '21:30' });
	assert.deepEqual(validWeigh([1, 2]), WEIGH_DEFAULT);
	assert.equal(weighDaysText([5, 1, 3]), 'Mo · Mi · Fr');
	assert.equal(weighDaysText([0, 1, 2, 3, 4, 5, 6]), 'Jeden Tag');
	assert.match(weighHint({ on: true, days: [1, 3, 5], time: '07:00' }), /^Mo · Mi · Fr um 07:00\./);
	assert.match(weighHint({}), /Vorgabe: aus/);
});

test('L-W04: Text ohne Zahl, ohne Ziel, gleich dem Go-Backend; öffnet Körper mit dem Gewichtsfeld', () => {
	const m = weighMessage();
	assert.deepEqual(m, { title: '⚖️ Kurz auf die Waage?', body: 'Eintragen dauert ein paar Sekunden.', url: '/koerper?wiegen' });
	assert.doesNotMatch(m.title + m.body, /\d|kg|Ziel|Gewicht|BMI/i);
	const shared = JSON.parse(readFileSync(new URL('../../../backend/push/testdata/messages.json', import.meta.url), 'utf8'));
	assert.deepEqual(TEXTS.weigh, shared.weigh);
});

test('L-W04: lokal nur an gewählten Tagen, nicht in der Vergangenheit, nicht an Tagen mit Eintrag', () => {
	const now = new Date(2026, 11, 14, 8, 0); // Montag 8:00: heute schon vorbei
	const w = { on: true, days: [1, 3], time: '07:00' };
	const refs = weighNotifications(w, { now, days: 14, weighed: new Set(['2026-12-16']), message: weighMessage }).map((n) => n.ref);
	assert.deepEqual(refs, ['weigh|2026-12-21', 'weigh|2026-12-23']);
	assert.deepEqual(weighNotifications({ ...w, on: false }, { now, message: weighMessage }), []);
	assert.deepEqual(weighNotifications({ ...w, days: [] }, { now, message: weighMessage }), []);
});

test('L-W04: Neu planen in der App lässt heute aus, wenn schon gewogen; Körperwerte stehen nie in der Mitteilung', async () => {
	const pad = (n) => String(n).padStart(2, '0');
	const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	const today = new Date();
	const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', notify: { reminder: false, weekly: false, plan: [] },
		weigh_remind: { on: true, days: [0, 1, 2, 3, 4, 5, 6], time: '23:59' }, body_log: [{ date: key(today), kg: 81.4 }] });
	await enableLocal();
	await refreshLocalPlan();
	const weigh = [...pending.values()].filter((n) => n.extra.ref.startsWith('weigh|'));
	const refs = weigh.map((n) => n.extra.ref);
	assert.ok(!refs.includes(`weigh|${key(today)}`));
	assert.ok(refs.includes(`weigh|${key(tomorrow)}`));
	for (const n of weigh) assert.doesNotMatch(n.title + n.body, /81|\d/);
});

test('L-W04: Kontofeld mit Seiteneffekt-Import und Eintrag in storageInfo', () => {
	assert.match(readFileSync(new URL('../../src/routes/+layout.svelte', import.meta.url), 'utf8'), /import '\$lib\/weighRemind';/);
	assert.match(readFileSync(new URL('../../src/lib/storageInfo.js', import.meta.url), 'utf8'), /'tl-weigh_remind'/);
});
