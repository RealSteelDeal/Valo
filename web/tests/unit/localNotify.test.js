import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { DEFAULT_NOTIFY, weeklyHint } from '../../src/lib/notify.js';
import { idOf, planNotifications, weeklyMessage, reminderMessage, currentWeek, localSchedule, localCancel, enableLocal, disableLocal, refreshLocalPlan, refreshIfNewDay, localEnabled, weekForAccount } from '../../src/lib/localNotify.js';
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

test('Plan mit Vorlauf (L-N04): 30 min vor der Planzeit, Uhrzeit im Text; unbekannter Vorlauf gilt als 0', () => {
	const now = new Date(2026, 11, 2, 9, 0);
	const plain = planNotifications({ notify: { ...DEFAULT_NOTIFY, weekly: false }, sessionDays: new Set(), now });
	const early = planNotifications({ notify: { ...DEFAULT_NOTIFY, weekly: false }, sessionDays: new Set(), now, lead: 30 });
	const mon = (l) => l.find((n) => n.ref === 'reminder|2026-12-07|16:00');
	assert.equal(mon(early).at, new Date(2026, 11, 7, 15, 30).getTime());
	assert.equal(mon(plain).at, new Date(2026, 11, 7, 16, 0).getTime());
	assert.ok(mon(early).body.startsWith('Heute um 16:00. '));
	assert.ok(!mon(plain).body.startsWith('Heute um'));
	const odd = planNotifications({ notify: { ...DEFAULT_NOTIFY, weekly: false }, sessionDays: new Set(), now, lead: 45 });
	assert.equal(mon(odd).at, mon(plain).at);
	// 8:30 am Mittwoch: die Erinnerung für 8:00 ist vorbei, mit 1 h Vorlauf auch die für 9:00 nicht mehr möglich
	const hour = planNotifications({ notify: { ...DEFAULT_NOTIFY, weekly: false }, sessionDays: new Set(), now: new Date(2026, 11, 9, 7, 30), lead: 60 });
	assert.ok(!hour.some((n) => n.ref === 'reminder|2026-12-09|08:00'), '7:30 ist nach 7:00');
});

test('Vorlauf: Beschreibung des Schalters folgt der Wahl, Werte wie RemindLead in Go', async () => {
	const { validLead, reminderHint, LEAD_CHOICES } = await import('../../src/lib/remindLead.js');
	assert.deepEqual(LEAD_CHOICES.map((c) => c.label), ['Zur Uhrzeit', '30\u00a0min vorher', '1\u00a0h vorher']);
	assert.equal(validLead(30), 30);
	assert.equal(validLead('60'), 60);
	assert.equal(validLead(45), 0);
	assert.equal(validLead(null), 0);
	assert.equal(reminderHint(0), 'Zur Uhrzeit im Wochenplan, solange der Termin nicht erledigt ist.');
	assert.equal(reminderHint(30), '30\u00a0min vor der Uhrzeit im Wochenplan, solange der Termin nicht erledigt ist.');
	assert.equal(reminderHint(60), '1\u00a0h vor der Uhrzeit im Wochenplan, solange der Termin nicht erledigt ist.');
});

test('Plan: Wochenrückblick am Sonntag 19:00, Schalter werden beachtet', () => {
	const now = new Date(2026, 11, 2, 9, 0);
	const week = { key: '2026-W49', week: 49, sessions: 2, kraft: 1, kraftSoll: 2, zone2: 28, warm: 20, soll: 56, shoulder: 1.5 };
	const list = planNotifications({ notify: { ...DEFAULT_NOTIFY, reminder: false }, sessionDays: new Set(), week, now });
	assert.equal(list.length, 1);
	assert.equal(list[0].ref, 'weekly|2026-W49');
	assert.equal(new Date(list[0].at).toString(), new Date(2026, 11, 6, 19, 0).toString());
	assert.equal(list[0].body, 'Kraft 1/2 · Ausdauer 28/56\u00a0min · Schulter Ø 1,5. Jede Einheit zählt. Nächste Woche: Mo und Fr Kraft, Mi Bonus.');
	assert.equal(planNotifications({ notify: { ...DEFAULT_NOTIFY, reminder: false, weekly: false }, sessionDays: new Set(), week, now }).length, 0);
	// Sonntag nach 19:00: kein Rückblick mehr für diese Woche
	assert.equal(planNotifications({ notify: { ...DEFAULT_NOTIFY, reminder: false }, sessionDays: new Set(), week, now: new Date(2026, 11, 6, 20) }).length, 0);
});

test('Texte wie im Go-Backend', () => {
	const mon = new Date(2026, 10, 30, 16); // Montag 30. 11. 2026: Kraft-Variante 3, Ausdauer 3, Bonus 1 (wie push_test.go)
	assert.equal(reminderMessage('kraft', '', false, mon).title, '🏋️ Kraft wartet');
	assert.equal(reminderMessage('ausdauer', '', false, mon).title, '🏃 Runde drehen? Ausdauer');
	assert.deepEqual(reminderMessage('kraft', 'Kraft A', false, mon), { title: '🏋️ Kraft A wartet', body: 'Einmal anfangen, dein Plan führt dich durch.', url: '/' });
	assert.equal(reminderMessage('ausdauer', 'Rad lang', true, mon).body, 'Rad lang zählt heute als Bonus. Nur wenn du Lust hast.');
	// Ausdauertag, der zum Soll zählt: ohne Bonus-Fassung, wie ReminderMessage in texts.go (A30)
	assert.doesNotMatch(reminderMessage('ausdauer', '', false, mon).body, /Bonus/);
	const day = new Date(2026, 11, 2, 6, 0); // Mittwoch
	const plan = (optional) => planNotifications({ notify: { reminder: true, weekly: false, plan: [{ day: 3, time: '08:00', kind: 'ausdauer', ...(optional === undefined ? {} : { optional }) }] }, sessionDays: new Set(), week: null, now: day })[0].body;
	assert.match(plan(undefined), /Bonus/);
	assert.match(plan(true), /Bonus/);
	assert.equal(plan(false), 'Gemütlich reicht völlig. Hauptsache, du bewegst dich.');
	const w = { week: 49, sessions: 2, kraft: 1, kraftSoll: 3, zone2: 40.4, warm: 0, soll: 50, shoulder: 2 };
	assert.deepEqual(weeklyMessage(w), { title: '📊 Dran geblieben, KW 49', body: 'Kraft 1/3 · Ausdauer 40/50\u00a0min · Schulter Ø 2. Jede Einheit zählt.', url: '/auswertung' });
	assert.equal(weeklyMessage({ ...w, kraftSoll: 0, soll: 0 }).body, 'Kraft 1 · Ausdauer 40\u00a0min · Schulter Ø 2.');
	assert.equal(weeklyMessage({ week: 49, sessions: 0 }).body, 'KW 49 blieb ohne Einheit. Die nächste gehört wieder dir.');
	assert.equal(weeklyMessage({ week: 49, sessions: 0 }).url, '/auswertung');
});

test('Erinnerung trägt den Namen der Routine aus dem Wochenplan', () => {
	const routines = [
		{ id: 'r1', name: 'Kraft A', kind: 'kraft' },
		{ id: 'r2', name: 'Kraft B', kind: 'kraft' },
		{ id: 'r3', name: 'Alt', kind: 'ausdauer', archived: true },
		{ id: 'r4', name: 'Rad lang', kind: 'ausdauer' }
	];
	const notify = { ...DEFAULT_NOTIFY, weekly: false, plan: [
		{ day: 1, time: '16:00', kind: 'kraft', routine: 'r2', optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: 'r3', optional: true },
		{ day: 5, time: '16:00', kind: 'kraft' }
	] };
	const list = planNotifications({ notify, sessionDays: new Set(), routines, now: new Date(2026, 11, 6, 9) });
	assert.deepEqual(list.slice(0, 3).map((n) => [n.ref, n.title]), [
		['reminder|2026-12-07|16:00', '🏋️ Kraft B? Läuft bei dir.'],
		['reminder|2026-12-09|08:00', '✨ Bonus heute: Rad lang'], // archiviert → erste aktive Ausdauer-Routine
		['reminder|2026-12-11|16:00', '🏋️ Kraft A ruft'] // ohne routine → erste Kraft-Routine
	]);
	assert.equal(planNotifications({ notify, sessionDays: new Set(), now: new Date(2026, 11, 6, 9) })[0].title, '🏋️ Kraft? Läuft bei dir.');
});

test('Woche: Soll aus goal_log, Kraft-Soll im Rückblick, Ausdauer aus allen Cardio-Teilen', () => {
	const e = (started, kind, shoulder, cardio) => ({ started, kind, shoulder, rpe: 0, duration: 60, cardio, sets: [] });
	const entries = [
		e('2026-11-30T15:00:00', 'kraft', 1, [{ phase: 'ausdauer', minutes: 28 }, { phase: 'aufwaermen', minutes: 10 }]),
		e('2026-12-02T08:00:00', 'ausdauer', 2, [{ phase: 'ausdauer', minutes: 45 }])
	];
	const log = [{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: '2026-11-30', kraft: 3, zone2: 50 }];
	const w = currentWeek(entries, log, new Date(2026, 11, 2, 12));
	assert.deepEqual(w, { key: '2026-W49', week: 49, sessions: 2, kraft: 1, kraftSoll: 3, zone2: 83, warm: 0, soll: 50, shoulder: 1.5 });
	assert.equal(weeklyMessage(w).body, 'Kraft 1/3 · Ausdauer 83/50\u00a0min · Schulter Ø 1,5. Da geht noch was.');
	assert.equal(currentWeek(entries, log, new Date(2026, 10, 27, 12)).soll, 56);
});

test('Woche: teilweise pausiert ohne übriges Soll gilt im Rückblick als Pause-Woche (wie applyPause in Go)', () => {
	const log = [{ from: '2000-01-03', kraft: 1, zone2: 30 }];
	localStorage.setItem('tl-progress', JSON.stringify({ value: { v: 1, breaks: [{ from: '2026-11-30', to: '2026-12-04', at: '2026-11-29T10:00:00Z', off: { '2026-11-30': { kraft: 1, zone2: 30 } } }] } }));
	const w = currentWeek([], log, new Date(2026, 11, 6, 12));
	assert.equal(w.paused, true);
	assert.match(weeklyMessage(w).title, /Pause-Woche/);
	localStorage.setItem('tl-progress', JSON.stringify({ value: { v: 1, breaks: [{ from: '2026-11-30', to: '2026-12-01', at: '2026-11-29T10:00:00Z', off: { '2026-11-30': { kraft: 0, zone2: 10 } } }] } }));
	assert.equal(currentWeek([], log, new Date(2026, 11, 6, 12)).paused, undefined, 'Soll bleibt: keine Pause-Woche');
});

test('Woche: ohne goal_log Rückfall auf die Phase', () => {
	const blocks = [
		{ id: 'warm', items: [{ exercise: 'warm', seconds: 600 }] },
		{ id: 'cardio', items: [{ exercise: 'z2', seconds: 'phase.cardio_min*60' }] }
	];
	const templates = [{ kind: 'kraft', phases: [{ key: 'a', cardio_min: 28 }, { key: 'b', cardio_min: 20 }], blocks }];
	const e = (started, kind, shoulder, cardio) => ({ started, kind, shoulder, rpe: 0, duration: 60, cardio, sets: [] });
	const entries = [
		e('2026-11-27T15:00:00', 'kraft', 9, [{ phase: 'ausdauer', minutes: 30 }]), // Vorwoche
		e('2026-11-30T15:00:00', 'kraft', 1, [{ phase: 'ausdauer', minutes: 28 }, { phase: 'aufwaermen', minutes: 10 }]),
		e('2026-12-02T08:00:00', 'ausdauer', 2, [{ phase: 'ausdauer', minutes: 45 }])
	];
	const w = currentWeek(entries, [], new Date(2026, 11, 2, 12), { templates, phaseLog: [{ phase: 'b', from: '2026-11-30' }] });
	assert.deepEqual(w, { key: '2026-W49', week: 49, sessions: 2, kraft: 1, kraftSoll: 2, zone2: 83, warm: 0, soll: 60, shoulder: 1.5 });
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

test('Geplante Mitteilungen enthalten nie Tipp-Titel', async () => {
	const { readFileSync } = await import('node:fs');
	const tipsSrc = readFileSync(new URL('../../src/lib/tips.js', import.meta.url), 'utf8');
	const stems = [...tipsSrc.matchAll(/title: [`']([^`'$]+)/g)].map((m) => m[1].trim()).filter((t) => t.length >= 8);
	assert.ok(stems.length >= 10, `${stems.length} Titel`);
	const now = new Date(2026, 11, 2, 9, 0);
	const week = { key: '2026-W49', week: 49, sessions: 2, kraft: 1, kraftSoll: 2, zone2: 28, warm: 20, soll: 56, shoulder: 5 };
	const list = planNotifications({ notify: DEFAULT_NOTIFY, sessionDays: new Set(), week, now });
	assert.ok(list.length > 1);
	const texts = [...list, reminderMessage('kraft'), weeklyMessage(week)].map((n) => `${n.title} ${n.body}`).join('\n');
	for (const t of stems) assert.ok(!texts.includes(t), t);
});

test('Aktivitäten außerhalb: geplante Mitteilungen ohne Notiz, eine Aktivität hebt die Erinnerung nicht auf', async () => {
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	const today = new Date();
	localStorage.setItem('tl-activity-outbox', JSON.stringify([{ client_id: 'a1', started: today.toISOString(), duration_min: 45, type: 'rad', intensity: 'mittel', km: 14, note: 'Notiz-Probe Knie' }]));
	pb.authStore.record.notify = { plan: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, time: '23:59', kind: 'kraft' })) };
	await refreshLocalPlan();
	const all = JSON.stringify([...pending.values()]);
	assert.ok(!/Notiz-Probe|Knie|rad\b|Aktivit/.test(all));
	const pad = (n) => String(n).padStart(2, '0');
	const key = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
	if (today.getHours() < 23) assert.ok([...pending.values()].some((n) => n.extra.ref === `reminder|${key}|23:59`));
});

test('E6: lokale Mitteilungen kennen BMI und „Was fällt schwer?“ nicht', async () => {
	const { readFileSync } = await import('node:fs');
	const src = readFileSync(new URL('../../src/lib/localNotify.js', import.meta.url), 'utf8');
	assert.ok(!/from '\.\/(ease|body|coachGoals|coach)\.js'|\bbmi\b|easeOf|prefs\.(floor|impact)/i.test(src));
});

// Gemeinsame Testfälle mit backend/push/push_test.go (TestWeeklyActivitiesShared): gleicher Rückblick in App und Web Push.
test('P4-2: Wochenrückblick mit Aktivitäten außerhalb wie im Go-Backend (gemeinsame Tabelle)', async () => {
	const { readFileSync } = await import('node:fs');
	const { buildActivities } = await import('../../src/lib/stats.js');
	const table = JSON.parse(readFileSync(new URL('../../../backend/push/testdata/weekly_activities.json', import.meta.url), 'utf8'));
	assert.ok(table.weeks.length >= 4);
	const at = (day) => new Date(2026, 10, 23 + day, 17, 0);
	for (const c of table.weeks) {
		const entries = c.sessions.map((x) => ({
			started: at(x.day).toISOString(), kind: x.kind, shoulder: x.shoulder, rpe: 0, duration: 60, sets: [], pending: false,
			cardio: [...(x.zone2 ? [{ phase: 'ausdauer', minutes: x.zone2 }] : []), ...(x.warm ? [{ phase: 'aufwaermen', minutes: x.warm }] : [])]
		}));
		const activities = buildActivities({ activities: c.activities.map((a, i) => ({ id: `a${i}`, client_id: `w${i}`, started: at(a.day).toISOString(), duration_min: a.minutes, type: a.type, intensity: a.intensity })) });
		const w = currentWeek(entries, [{ from: '2026-11-23', ...c.goal }], new Date(2026, 10, 29, 19), {}, activities);
		const m = weeklyMessage(w);
		assert.equal(m.title, c.title, c.name);
		assert.equal(m.body, c.body, c.name);
	}
});

test('P4-2: Rückblick ohne Aktivitäten unverändert, refresh liest Aktivitäten ohne Notiz', async () => {
	const e = [{ started: '2026-11-30T15:00:00', kind: 'kraft', shoulder: 1, rpe: 0, duration: 60, sets: [], cardio: [{ phase: 'aufwaermen', minutes: 10 }] }];
	assert.deepEqual(currentWeek(e, [], new Date(2026, 11, 2, 12)), currentWeek(e, [], new Date(2026, 11, 2, 12), {}, []));
	const { readFileSync } = await import('node:fs');
	const src = readFileSync(new URL('../../src/lib/localNotify.js', import.meta.url), 'utf8');
	assert.ok(src.includes("collection('activities').getFullList({ filter: pb.filter('started >= {:d}', { d: since }), fields: ACTIVITY_FIELDS })"));
	const { ACTIVITY_FIELDS } = await import('../../src/lib/stats.js');
	assert.ok(!ACTIVITY_FIELDS.split(',').includes('note'));
});

// Eine Einheit der Woche, sonst lautet der Rückblick „keine Einheit erfasst“ (Aktivitäten allein reichen nicht).
const SESSION = () => [{ id: 's1', template: '', title: '', kind: 'kraft', phase: '', started: new Date().toISOString(), duration_min: 60, shoulder: 0, rpe: 0, client_id: 'k1' }];

// Nachprüfung P4-2: Scheitert nur der Abruf der Aktivitäten, bleibt der zuletzt bekannte Stand derselben Woche
// (wie in `loadStatsData`), statt `tl-local-week` mit einer leeren Liste zu überschreiben.
test('P4-2: Teilausfall beim Abruf der Aktivitäten behält den bekannten Stand der Woche', async () => {
	const { weekStart } = await import('../../src/lib/stats.js');
	const { dayKey } = await import('../../src/lib/phase.js');
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	const monday = dayKey(weekStart(new Date()));
	const known = { id: 'x1', client_id: 'c1', started: new Date().toISOString(), duration_min: 60, type: 'rad', intensity: 'mittel', km: 0 };
	localStorage.setItem('tl-local-week', JSON.stringify({ monday, data: { sessions: [], sets: [], cardio: [], activities: [known] } }));
	const asked = [];
	pb.collection = (name) => ({
		getFullList: async () => {
			asked.push(name);
			if (name === 'activities') { const e = new Error('abgerissen'); e.status = 0; throw e; }
			return name === 'sessions' ? SESSION() : [];
		}
	});
	await refreshLocalPlan();
	assert.deepEqual(asked.sort(), ['activities', 'cardio_logs', 'sessions', 'set_logs']);
	const week = JSON.parse(localStorage.getItem('tl-local-week'));
	assert.equal(week.monday, monday);
	assert.deepEqual(week.data.activities, [known]);
	assert.ok(week.data.at); // Abrufzeit für eben hochgeladene Aktivitäten
	const now = new Date();
	if (now.getDay() !== 0 || now.getHours() < 19) {
		const weekly = [...pending.values()].find((n) => n.extra.ref.startsWith('weekly|'));
		assert.match(weekly.body, /Ausdauer 60\u00a0min/);
	}
	// Anderer Montag im Speicher: nichts Fremdes übernehmen
	localStorage.setItem('tl-local-week', JSON.stringify({ monday: '2020-01-06', data: { sessions: [], sets: [], cardio: [], activities: [known] } }));
	await refreshLocalPlan();
	assert.deepEqual(JSON.parse(localStorage.getItem('tl-local-week')).data.activities, []);
});

test('P4-2: eben hochgeladene Aktivität zählt im lokalen Rückblick, auch wenn Warteschlange und Abruf sie nicht kennen', async () => {
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	const started = new Date().toISOString();
	localStorage.setItem('tl-activity-done', JSON.stringify([{ id: 'x9', client_id: 'c9', started, duration_min: 40, type: 'laufen', intensity: 'mittel', km: 0, uploadedAt: new Date(Date.now() + 60000).toISOString() }]));
	pb.collection = (name) => ({ getFullList: async () => (name === 'sessions' ? SESSION() : []) }); // Abruf kam vor dem Upload an
	await refreshLocalPlan();
	const now = new Date();
	if (now.getDay() !== 0 || now.getHours() < 19) {
		const weekly = [...pending.values()].find((n) => n.extra.ref.startsWith('weekly|'));
		assert.match(weekly.body, /Ausdauer 40\u00a0min/);
	}
});

// Freunde-Paket 5.5 (D22): Wochenrückblick neuer Konten ohne „Schulter Ø“, wie WeeklyMessage im Go-Backend;
// Bestandskonten (und Konten ohne lesbares created) behalten den Text.
test('F3: Wochenrückblick ohne Schulterwert für Konten ab dem Stichtag, gleicher Stichtag wie im Go-Backend', async () => {
	const w = { week: 49, sessions: 2, kraft: 1, kraftSoll: 2, zone2: 25, soll: 40, warm: 0, shoulder: 3 };
	assert.equal(weeklyMessage(w).body, 'Kraft 1/2 · Ausdauer 25/40\u00a0min · Schulter Ø 3. Jede Einheit zählt.');
	assert.equal(weeklyMessage({ ...w, noShoulder: true }).body, 'Kraft 1/2 · Ausdauer 25/40\u00a0min. Jede Einheit zählt.');
	assert.equal(weeklyMessage({ week: 49, sessions: 0, noShoulder: true }).body, weeklyMessage({ week: 49, sessions: 0 }).body);
	const { readFileSync } = await import('node:fs');
	const { LEGACY_BEFORE } = await import('../../src/lib/legacy.js');
	const go = readFileSync(new URL('../../../backend/push/scheduled.go', import.meta.url), 'utf8');
	const m = go.match(/LegacyBefore = time\.Date\((\d+), (\d+), (\d+), (\d+), (\d+), (\d+), 0, time\.UTC\)/);
	assert.ok(m, 'LegacyBefore in scheduled.go');
	const [y, mo, d, h, mi, s] = m.slice(1).map(Number);
	assert.equal(Date.UTC(y, mo - 1, d, h, mi, s), Date.parse(LEGACY_BEFORE));
	// localNotify.js lädt dafür nicht das Trainingsprofil
	const src = readFileSync(new URL('../../src/lib/localNotify.js', import.meta.url), 'utf8');
	assert.ok(src.includes("from './legacy.js'") && !src.includes("from './coach.js'"));

	if (new Date().getDay() === 0 && new Date().getHours() >= 19) return; // Rückblick dieser Woche schon vorbei
	for (const [created, shoulder] of [['2026-12-04 00:00:00.000Z', false], ['2026-11-01 08:00:00.000Z', true], [undefined, true]]) {
		fakePlugin();
		globalThis.Capacitor = { isNativePlatform: () => true };
		pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', notify: null, ...(created ? { created } : {}) });
		await enableLocal();
		pb.collection = (name) => ({ getFullList: async () => (name === 'sessions' ? [{ ...SESSION()[0], shoulder: 4 }] : []) });
		await refreshLocalPlan();
		const weekly = [...pending.values()].find((n) => n.extra.ref.startsWith('weekly|'));
		assert.equal(/Schulter/.test(weekly.body), shoulder, `${created}: ${weekly.body}`);
	}
});

// Freunde-Paket 5.5 (D22): Konten ab dem Stichtag bekommen den Rückblick ohne Schulterwert – auch in der iPhone-App
// (geplant über refreshLocalPlan) und in der Beschreibung des Schalters in den Einstellungen.
test('D22: Wochenrückblick der App ohne „Schulter“ für neue Konten, mit für Bestandskonten', async () => {
	const w = { key: '2026-W49', week: 49, sessions: 1, kraft: 1, kraftSoll: 2, zone2: 0, warm: 0, soll: 0, shoulder: 3 };
	assert.equal(weekForAccount(w, { created: '2026-12-04 00:00:00.000Z' }).noShoulder, true);
	assert.equal(weekForAccount(w, { created: '2026-12-03 23:59:59.999Z' }).noShoulder, false);
	assert.equal(weekForAccount(w, {}).noShoulder, false); // unbekannt = Bestandskonto
	assert.equal(w.noShoulder, undefined, 'Eingabe bleibt unverändert');
	const scheduled = async (created) => {
		fakePlugin();
		globalThis.Capacitor = { isNativePlatform: () => true };
		await enableLocal();
		pending.clear();
		// Sonntag nach dem Rückblick wäre der nächste erst nächste Woche: dann mit Montag rechnen
		const real = new Date();
		const now = real.getDay() === 0 ? new Date(real.getFullYear(), real.getMonth(), real.getDate() + 1, 10, 0) : real;
		localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'x', session: { kind: 'kraft', started: now.toISOString(), shoulder: 3 }, sets: [], cardio: [] }]));
		pb.authStore.record.created = created;
		pb.authStore.record.notify = { weekly: true, plan: [] };
		await refreshLocalPlan(now);
		const weekly = [...pending.values()].filter((n) => n.extra.ref.startsWith('weekly|'));
		assert.equal(weekly.length, 1);
		return weekly[0].body;
	};
	const fresh = await scheduled('2026-12-10 08:00:00.000Z');
	assert.match(fresh, /^Kraft 1/);
	assert.doesNotMatch(fresh, /Schulter/);
	assert.match(await scheduled('2026-01-10 08:00:00.000Z'), /Schulter Ø 3/);
	assert.equal(weeklyHint({ created: '2026-01-10 08:00:00.000Z' }, false), 'Sonntag um 19:00: Kraft und Ausdauer der Woche.'); // ohne Schulter-Einschränkung
	assert.equal(weeklyHint({ created: '2026-12-10 08:00:00.000Z' }), 'Sonntag um 19:00: Kraft und Ausdauer der Woche.');
	assert.equal(weeklyHint({ created: '2026-01-10 08:00:00.000Z' }), 'Sonntag um 19:00: Kraft, Ausdauer und Schulter der Woche.');
	const settings = (await import('node:fs')).readFileSync(new URL('../../src/routes/einstellungen/mitteilungen/+page.svelte', import.meta.url), 'utf8');
	assert.match(settings, /\['weekly', 'Wochenrückblick', weeklyHint\(pb\.authStore\.record, asksShoulder\(\)\)\]/);
});

test('Lokale Mitteilungen: kein Abruf von Schlüsseldaten oder verschlüsselten Feldern (F-E5)', async () => {
	const { readFileSync } = await import('node:fs');
	const src = readFileSync(new URL('../../src/lib/localNotify.js', import.meta.url), 'utf8');
	assert.ok(!/\benc_|\bcrypt\b|e2e_on|vault/i.test(src));
});

test('Neu planen während eines Durchgangs: Upload fertig dazwischen → Hinweis storniert (A17)', async () => {
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	const started = '2026-03-03T10:00:00.000Z';
	localStorage.setItem('tl-outbox', JSON.stringify([{ client_id: 'c1', tplKey: 'x', session: { kind: 'kraft', started, shoulder: 0 }, sets: [], cardio: [] }]));
	await localSchedule(`upload|${started}`, Date.now() + 60000, { title: 'wartet' });
	let open;
	const gate = new Promise((r) => (open = r));
	pb.collection = () => ({ getFullList: async () => { await gate; return []; } });
	const first = refreshLocalPlan();
	await new Promise((r) => setTimeout(r, 10));
	localStorage.setItem('tl-outbox', '[]'); // Upload fertig, während der erste Durchgang wartet
	const second = refreshLocalPlan();
	open();
	await Promise.all([first, second]);
	assert.ok(![...pending.values()].some((n) => n.extra.ref === `upload|${started}`));
});

test('Eben hochgeladene Einheit zählt: Abruf scheitert, keine Erinnerung heute (A18)', async () => {
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	const today = new Date();
	const pad = (n) => String(n).padStart(2, '0');
	const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	// Wochenstand von vor dem Upload liegt im Gerät, der Abruf danach scheitert (Standard in beforeEach)
	const monday = new Date(today); monday.setHours(0, 0, 0, 0); monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
	localStorage.setItem('tl-local-week', JSON.stringify({ monday: key(monday), data: { at: new Date(Date.now() - 3600000).toISOString(), sessions: [], sets: [], cardio: [], activities: [] } }));
	localStorage.setItem('tl-outbox-done', JSON.stringify([{ client_id: 'c9', sessionId: 's9', uploadedAt: new Date().toISOString(), tplKey: 'x', session: { kind: 'kraft', started: today.toISOString(), shoulder: 0 }, sets: [], cardio: [] }]));
	pb.authStore.record.notify = { plan: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, time: '23:59', kind: 'kraft' })) };
	await refreshLocalPlan();
	const refs = [...pending.values()].map((n) => n.extra.ref);
	const tomorrow = new Date(today); tomorrow.setDate(today.getDate() + 1);
	assert.ok(!refs.includes(`reminder|${key(today)}|23:59`));
	assert.ok(refs.includes(`reminder|${key(tomorrow)}|23:59`));
});

test('Zurück im Vordergrund: an einem neuen Tag neu planen, am selben Tag nicht (A31)', async () => {
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	pb.authStore.record.notify = { plan: [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, time: '23:59', kind: 'kraft' })) };
	// Termine in der Vergangenheit plant das Modul nicht ein (`at > Date.now()`): Tage relativ zu heute
	const pad = (n) => String(n).padStart(2, '0');
	const key = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
	const at = (offset, hour) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setHours(hour, 0, 0, 0); return d; };
	await refreshLocalPlan(at(1, 9));
	assert.ok(pending.size > 0);
	pending.clear();
	await refreshIfNewDay(at(1, 20));
	assert.equal(pending.size, 0, 'derselbe Tag: nichts');
	await refreshIfNewDay(at(9, 9));
	const refs = [...pending.values()].map((n) => n.extra.ref);
	assert.ok(refs.includes(`reminder|${key(at(22, 9))}|23:59`), 'Plan reicht wieder 14 Tage ab dem neuen Tag');
});

test('Erinnerung nur für offene Termine (L-T46) und nicht in der Pause (L-S07)', () => {
	const now = new Date(2026, 11, 7, 7, 0); // Mo
	const notify = { ...DEFAULT_NOTIFY, weekly: false, plan: [{ day: 1, time: '16:00', kind: 'kraft', optional: false }, { day: 5, time: '16:00', kind: 'kraft', optional: false }] };
	const refs = (opts) => planNotifications({ notify, sessionDays: new Set(), now, ...opts }).map((n) => n.ref).filter((r) => r.startsWith('reminder|2026-12-'));
	// Montag früh schon eine Kraft-Einheit (vor der Planzeit): Mo erledigt; Freitag bleibt offen
	const entries = [{ id: 'a', kind: 'kraft', started: new Date(2026, 11, 7, 6, 0).toISOString(), duration: 40, sets: [], cardio: [] }];
	assert.deepEqual(refs({ entries }), ['reminder|2026-12-11|16:00', 'reminder|2026-12-14|16:00', 'reminder|2026-12-18|16:00']);
	// diese Woche pausiert: erst nächste Woche wieder
	const week = (k) => k >= '2026-12-07' && k <= '2026-12-13';
	assert.deepEqual(refs({ paused: week }), ['reminder|2026-12-14|16:00', 'reminder|2026-12-18|16:00']);
	// Pause auf den Tag genau (20. 12. 2026): nur der Freitag pausiert, Montag 14. erinnert wieder
	assert.deepEqual(refs({ paused: (k) => k === '2026-12-11' }), ['reminder|2026-12-07|16:00', 'reminder|2026-12-14|16:00', 'reminder|2026-12-18|16:00']);
	// mit Einheiten: pausierter Tag fällt auch im Termin-Modell weg
	assert.deepEqual(refs({ entries, paused: (k) => k === '2026-12-11' }), ['reminder|2026-12-14|16:00', 'reminder|2026-12-18|16:00']);
});

test('Lauf draußen am Ausdauer-Tag: keine Erinnerung mehr (wie Go TestReminderActivityDone)', () => {
	const now = new Date(2026, 11, 11, 8, 0); // Fr
	const notify = { ...DEFAULT_NOTIFY, weekly: false, plan: [{ day: 5, time: '16:00', kind: 'ausdauer', optional: false }] };
	const refs = (activities) => planNotifications({ notify, sessionDays: new Set(), now, activities }).map((n) => n.ref).filter((r) => r.startsWith('reminder|2026-12-1'));
	const run = { id: 'x', started: new Date(2026, 11, 11, 7, 0).toISOString(), type: 'laufen', intensity: 'mittel', duration: 30, counts: true };
	assert.deepEqual(refs([run]), ['reminder|2026-12-18|16:00']);
	assert.deepEqual(refs([{ ...run, intensity: 'leicht', counts: false }]), ['reminder|2026-12-11|16:00', 'reminder|2026-12-18|16:00']);
});

test('Wochenrückblick: zügiger Ausdauer-Teil zählt doppelt (wie Go TestWeeklyBriskCardio)', () => {
	const entries = [{ started: '2026-11-30T15:00:00', kind: 'ausdauer', shoulder: 0, rpe: 0, duration: 45, sets: [], cardio: [
		{ phase: 'ausdauer', role: 'main', device: 'laufband_laufen', minutes: 15, speed_kmh: 9 },
		{ phase: 'aufwaermen', role: 'warm', device: 'laufband_laufen', minutes: 10, speed_kmh: 9 },
		{ phase: 'ausdauer', role: 'main', device: 'rad', minutes: 20, watts: 60 }
	] }];
	const w = currentWeek(entries, [{ from: '2026-11-30', kraft: 0, zone2: 50 }], new Date(2026, 11, 2, 12));
	assert.equal(w.zone2, 60);
});

test('Wochenrückblick: leere Einheit zählt nicht als Einheit und nicht für den Schulterwert (wie Go SummarizeWeek)', () => {
	const now = new Date(2026, 11, 2, 12);
	const full = { started: new Date(2026, 11, 1, 17).toISOString(), kind: 'kraft', duration: 60, shoulder: 2, sets: [{ type: '' }], cardio: [] };
	const empty = { started: new Date(2026, 11, 2, 9).toISOString(), kind: 'kraft', duration: 3, shoulder: 8, sets: [], cardio: [] };
	const w = currentWeek([full, empty], [{ from: '2026-11-30', kraft: 2, zone2: 0 }], now);
	assert.equal(w.sessions, 1);
	assert.equal(w.kraft, 1);
	assert.equal(w.shoulder, 2);
	assert.equal(currentWeek([empty], [{ from: '2026-11-30', kraft: 2, zone2: 0 }], now).sessions, 0);
});

test('Stornieren überschreibt nichts, was währenddessen geplant wurde (SW-08)', async () => {
	fakePlugin();
	await enableLocal();
	await localSchedule('s1|rest', Date.now() + 60000, { title: 'alt' });
	// Die Brücke braucht für das Storno einen Moment; in der Zeit plant die Einheit ihr Pausenende
	const cancel = globalThis.__tlLocalNotify.cancel;
	let during;
	globalThis.__tlLocalNotify.cancel = async (arg) => {
		await cancel(arg);
		if (during || !arg.notifications.some((n) => n.id === idOf('s1|rest'))) return;
		during = true;
		await localSchedule('s2|rest', Date.now() + 90000, { title: 'neu' });
	};
	await localCancel('s1|', true);
	assert.ok(pending.has(idOf('s2|rest')));
	// Das Register kennt die neue Mitteilung noch: Aufräumen nach dem Präfix findet sie
	await localCancel('s2|', true);
	assert.ok(!pending.has(idOf('s2|rest')), 'über das Register storniert');
});

test('Neu planen: ein Aufruf für alle, alter Plan bleibt bis zum Erfolg, Entfallenes wird storniert (SW-09)', async () => {
	fakePlugin();
	globalThis.Capacitor = { isNativePlatform: () => true };
	await enableLocal();
	const all = [0, 1, 2, 3, 4, 5, 6].map((day) => ({ day, time: '23:59', kind: 'kraft' }));
	pb.authStore.record.notify = { plan: all };
	const at = (offset, hour) => { const d = new Date(); d.setDate(d.getDate() + offset); d.setHours(hour, 0, 0, 0); return d; };
	await refreshLocalPlan(at(1, 9));
	const before = new Set([...pending.values()].map((n) => n.extra.ref));
	assert.ok(before.size > 5);
	// Zählen: ein schedule mit allen, kein Storno, solange sich nichts ändert
	const calls = { schedule: 0, cancel: 0 };
	const { schedule, cancel } = globalThis.__tlLocalNotify;
	globalThis.__tlLocalNotify.schedule = async (a) => { calls.schedule++; return schedule(a); };
	globalThis.__tlLocalNotify.cancel = async (a) => { calls.cancel++; return cancel(a); };
	await refreshLocalPlan(at(1, 10));
	assert.deepEqual(calls, { schedule: 1, cancel: 0 });
	assert.deepEqual(new Set([...pending.values()].map((n) => n.extra.ref)), before);
	// Scheitert das Planen, bleibt der alte Plan stehen, und die Rückkehr am selben Tag versucht es noch einmal
	globalThis.__tlLocalNotify.schedule = async () => { calls.schedule++; throw new Error('Brücke weg'); };
	await refreshLocalPlan(at(2, 9));
	assert.deepEqual(new Set([...pending.values()].map((n) => n.extra.ref)), before, 'nichts storniert');
	globalThis.__tlLocalNotify.schedule = async (a) => { calls.schedule++; return schedule(a); };
	const n = calls.schedule;
	await refreshIfNewDay(at(2, 12));
	assert.equal(calls.schedule, n + 1, 'derselbe Tag, aber der letzte Versuch war gescheitert');
	// Bricht das Modul mittendrin ab, kennt das Register schon, was am Gerät liegen kann
	pb.authStore.record.notify = { plan: all.map((p) => ({ ...p, time: '22:00' })) };
	globalThis.__tlLocalNotify.schedule = async ({ notifications }) => { pending.set(notifications[0].id, notifications[0]); throw new Error('mittendrin'); };
	await refreshLocalPlan(at(2, 12));
	const half = [...pending.values()].map((x) => x.extra.ref).find((r) => r.endsWith('|22:00'));
	assert.ok(half && JSON.parse(localStorage.getItem('tl-local-refs') || '{}')[half] > 0, 'halb Geplantes steht im Register');
	globalThis.__tlLocalNotify.schedule = async (a) => { calls.schedule++; return schedule(a); };
	// Meldungen der laufenden Einheit und Tests überstehen das Neuplanen
	await localSchedule('2026-12-24T10:00:00.000Z|rest', Date.now() + 60000, { title: 'Pause vorbei' });
	await localSchedule('test|1', Date.now() + 60000, { title: 'Test' });
	// Weniger Trainingstage: die entfallenen Erinnerungen werden in einem Aufruf storniert
	pb.authStore.record.notify = { plan: all.slice(0, 1) };
	calls.cancel = 0;
	await refreshLocalPlan(at(2, 13));
	assert.equal(calls.cancel, 1);
	const left = [...pending.values()].map((x) => x.extra.ref).filter((r) => r.startsWith('reminder|'));
	assert.ok(left.length > 0 && left.length <= 3, `nur noch der eine Wochentag: ${left.length}`);
	assert.ok(!left.some((r) => r.endsWith('|22:00')), 'auch das halb Geplante ist storniert');
	assert.ok(pending.has(idOf('2026-12-24T10:00:00.000Z|rest')) && pending.has(idOf('test|1')));
});
