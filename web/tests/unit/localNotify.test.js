import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { DEFAULT_NOTIFY } from '../../src/lib/notify.js';
import { idOf, planNotifications, weeklyMessage, reminderMessage, currentWeek, localSchedule, localCancel, enableLocal, disableLocal, refreshLocalPlan, localEnabled } from '../../src/lib/localNotify.js';
import { schedulePush, cancelPush } from '../../src/lib/push.js';

let pending;
function fakePlugin({ grant = 'granted' } = {}) {
	pending = new Map();
	globalThis.__tlLocalNotify = {
		requestPermissions: async () => ({ display: grant }),
		checkPermissions: async () => ({ display: grant }),
		schedule: async ({ notifications }) => { for (const n of notifications) pending.set(n.id, n); },
		cancel: async ({ notifications }) => { for (const n of notifications) pending.delete(n.id); },
		getPending: async () => ({ notifications: [...pending.values()].map((n) => ({ id: n.id })) }),
		addListener: async () => ({ remove() {} })
	};
}

beforeEach(() => {
	localStorage.clear();
	delete globalThis.__tlLocalNotify;
	delete globalThis.Capacitor;
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', notify: null });
	Object.defineProperty(pb.authStore, 'isValid', { get: () => true, configurable: true });
	pb.collection = () => ({ getFullList: async () => { throw new Error('offline'); } });
});

test('IDs: stabil, positiv, verschieden', () => {
	assert.equal(idOf('a|b'), idOf('a|b'));
	assert.notEqual(idOf('reminder|2026-12-01|16:00'), idOf('reminder|2026-12-02|16:00'));
	for (const r of ['x', 'weekly|2026-W49', 'upload|2026-12-01T15:00:00.000Z']) assert.ok(idOf(r) > 0 && idOf(r) < 2 ** 31);
});

test('Plan: Erinnerungen der nächsten 14 Tage laut Trainingsplan, nicht an Tagen mit Einheit, nicht in der Vergangenheit', () => {
	const now = new Date(2026, 11, 2, 9, 0); // Mittwoch 9:00
	const list = planNotifications({ notify: { ...DEFAULT_NOTIFY, weekly: false }, sessionDays: new Set(['2026-12-04']), now });
	const refs = list.map((n) => n.ref);
	assert.ok(!refs.includes('reminder|2026-12-02|08:00'), 'heute 8:00 ist vorbei');
	assert.ok(!refs.includes('reminder|2026-12-04|16:00'), 'Freitag schon trainiert');
	assert.ok(refs.includes('reminder|2026-12-07|16:00'));
	assert.ok(refs.includes('reminder|2026-12-09|08:00'));
	assert.equal(refs.at(-1), 'reminder|2026-12-14|16:00'); // Fenster 2.–15.12., letzter Plantag Mo 14.12.
	assert.deepEqual(refs, ['reminder|2026-12-07|16:00', 'reminder|2026-12-09|08:00', 'reminder|2026-12-11|16:00', 'reminder|2026-12-14|16:00']);
});

test('Plan: Wochenrückblick am Sonntag 19:00, Schalter werden beachtet', () => {
	const now = new Date(2026, 11, 2, 9, 0);
	const week = { key: '2026-W49', week: 49, sessions: 2, kraft: 1, zone2: 28, warm: 20, soll: 56, shoulder: 1.5 };
	const list = planNotifications({ notify: { ...DEFAULT_NOTIFY, reminder: false }, sessionDays: new Set(), week, now });
	assert.equal(list.length, 1);
	assert.equal(list[0].ref, 'weekly|2026-W49');
	assert.equal(new Date(list[0].at).toString(), new Date(2026, 11, 6, 19, 0).toString());
	assert.equal(list[0].body, 'Kraft 1/2 · Zone 2 28/56 min · Aufwärmen 20 min · Schulter Ø 1,5');
	assert.equal(planNotifications({ notify: { ...DEFAULT_NOTIFY, reminder: false, weekly: false }, sessionDays: new Set(), week, now }).length, 0);
	// Sonntag nach 19:00: kein Rückblick mehr für diese Woche
	assert.equal(planNotifications({ notify: { ...DEFAULT_NOTIFY, reminder: false }, sessionDays: new Set(), week, now: new Date(2026, 11, 6, 20) }).length, 0);
});

test('Texte wie im Go-Backend', () => {
	assert.equal(reminderMessage('kraft').title, 'Heute ist Krafttag');
	assert.equal(reminderMessage('ausdauer').title, 'Heute ist Ausdauertag');
	assert.equal(weeklyMessage({ week: 49, sessions: 0 }).body, 'Diese Woche keine Einheit erfasst. Neue Woche, neuer Anlauf.');
	assert.equal(weeklyMessage({ week: 49, sessions: 0 }).url, '/auswertung');
});

test('Woche: Zahlen aus Einheiten der laufenden Woche, Soll aus der Phase', () => {
	const templates = [{ kind: 'kraft', phases: [{ key: 'a', cardio_min: 28 }, { key: 'b', cardio_min: 20 }] }];
	const e = (started, kind, shoulder, cardio) => ({ started, kind, shoulder, rpe: 0, duration: 60, cardio, sets: [] });
	const entries = [
		e('2026-11-27T15:00:00', 'kraft', 9, [{ phase: 'ausdauer', minutes: 30 }]), // Vorwoche
		e('2026-11-30T15:00:00', 'kraft', 1, [{ phase: 'ausdauer', minutes: 28 }, { phase: 'aufwaermen', minutes: 10 }]),
		e('2026-12-02T08:00:00', 'ausdauer', 2, [{ phase: 'ausdauer', minutes: 45 }])
	];
	const w = currentWeek(entries, templates, [{ phase: 'b', from: '2026-11-30' }], new Date(2026, 11, 2, 12));
	assert.deepEqual(w, { key: '2026-W49', week: 49, sessions: 2, kraft: 1, zone2: 73, warm: 10, soll: 40, shoulder: 1.5 });
});

test('Planen/Stornieren am Gerät, Präfix storniert alle passenden', async () => {
	fakePlugin();
	await localSchedule('x|1', Date.now() + 60000, { title: 'A' });
	assert.equal(pending.size, 0, 'ohne Aktivierung nichts');
	await enableLocal();
	assert.equal(localEnabled(), true);
	await localSchedule('a|1', Date.now() + 60000, { title: 'A', url: '/einheit' });
	await localSchedule('a|2', Date.now() + 60000, { title: 'B' });
	await localSchedule('b|1', Date.now() + 60000, { title: 'C' });
	await localSchedule('old', Date.now() - 1000, { title: 'vorbei' });
	assert.equal(pending.get(idOf('a|1')).extra.url, '/einheit');
	assert.ok(!pending.has(idOf('old')));
	await localCancel('a|', true);
	assert.deepEqual([...pending.keys()].filter((id) => id === idOf('a|1') || id === idOf('a|2')), []);
	assert.ok(pending.has(idOf('b|1')));
	await disableLocal();
	assert.equal(pending.size, 0);
	assert.equal(localEnabled(), false);
});

test('Abgelehnte Erlaubnis', async () => {
	fakePlugin({ grant: 'denied' });
	await assert.rejects(enableLocal(), /denied/);
	assert.equal(localEnabled(), false);
});

test('In der App laufen Pausen-Meldungen lokal statt über den Server', async () => {
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	const sent = [];
	pb.send = async (path) => { sent.push(path); return {}; };
	await schedulePush('rest', 's|rest', Date.now() + 90000, { title: 'Pause vorbei', url: '/einheit' });
	assert.ok(pending.has(idOf('s|rest')));
	await cancelPush('s|', true);
	assert.ok(!pending.has(idOf('s|rest')));
	assert.deepEqual(sent, []);
});

test('Neu planen: offline mit Outbox, heutiger Tag mit Einheit entfällt, erledigte Upload-Hinweise weg', async () => {
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	await localSchedule('upload|2026-01-01T10:00:00.000Z', Date.now() + 60000, { title: 'alt' });
	const today = new Date();
	localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'x', session: { kind: 'kraft', started: today.toISOString(), shoulder: 0 }, sets: [], cardio: [] }]));
	pb.authStore.record.notify = { plan: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, time: '23:59', kind: 'kraft' })) };
	await refreshLocalPlan();
	const refs = [...pending.values()].map((n) => n.extra.ref);
	const pad = (n) => String(n).padStart(2, '0');
	const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
	assert.ok(!refs.includes(`reminder|${key(today)}|23:59`));
	assert.ok(refs.includes(`reminder|${key(tomorrow)}|23:59`));
	assert.ok(!refs.some((r) => r.startsWith('upload|')));
	// laufende Einheit behält ihren Upload-Hinweis
	localStorage.setItem('tl-live', JSON.stringify({ startedAt: '2026-02-02T10:00:00.000Z' }));
	await localSchedule('upload|2026-02-02T10:00:00.000Z', Date.now() + 60000, { title: 'läuft' });
	await refreshLocalPlan();
	assert.ok([...pending.values()].some((n) => n.extra.ref === 'upload|2026-02-02T10:00:00.000Z'));
	assert.ok(refs.some((r) => r.startsWith('weekly|')) || today.getDay() === 0);
});
