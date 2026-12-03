import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';
import { resolveTemplate } from '../helpers/legacyResolve.js';
import { legacyZone2Soll, weekStart } from '../../src/lib/stats.js';
import { fromLegacy } from '../../src/lib/data.js';
import { phaseAt, dayKey } from '../../src/lib/phase.js';
import { goalAt } from '../../src/lib/goal.js';

// Daten-Migration auf Routinen (1796745800_routines_data.js) gegen den Fake-`app`, Donnerstag 3.12.2026.
const FILE = '1796745800_routines_data.js';
const NOW = new Date(2026, 11, 3, 12, 0);
class FixedDate extends Date {
	constructor(...a) { if (a.length) super(...a); else super(NOW.getTime()); }
	static now() { return NOW.getTime(); }
}
const DEFAULT_PLAN = [{ day: 1, time: '16:00', kind: 'kraft' }, { day: 3, time: '08:00', kind: 'ausdauer' }, { day: 5, time: '16:00', kind: 'kraft' }];
const NOTIFY = { tz: 'Europe/Vienna', rest: true, reminder: true, upload: false, weekly: true, plan: DEFAULT_PLAN };

function world() {
	const out = loadSeed();
	const gk = out.templates.find((t) => t.key === 'gk');
	const mi = out.templates.find((t) => t.key === 'mi');
	out.templates.push(
		{ ...structuredClone(gk), id: 'own_gk', key: 'gk.u.u1', user: 'u1', phases: [{ key: 'a', label: 'Woche 1–2', sets: 2, kraft_min: 22, cardio_min: 28 }, { key: 'b', label: 'Ab Woche 3', sets: 3, kraft_min: 30, cardio_min: 30 }] },
		{ ...structuredClone(mi), id: 'own_x', key: 'mi2.u.u1', name: 'Samstag', user: 'u1', sort: 3 },
		{ ...structuredClone(gk), id: 'own_other', key: 'gk.u.u9', user: 'u9', phases: [{ key: 'a', sets: 2, kraft_min: 22, cardio_min: 99 }] }
	);
	out.users = [
		{ id: 'u1', email: 'a@example.at', phase_log: [{ phase: 'b', from: '2026-11-23' }], notify: structuredClone(NOTIFY) },
		{ id: 'u2', email: 'b@example.at' },
		{ id: 'u3', email: 'c@example.at', phase_log: [], notify: { tz: 'Europe/Vienna', plan: [{ day: 1, time: '16:00', kind: 'kraft' }, { day: 3, time: '16:00', kind: 'kraft' }, { day: 5, time: '16:00', kind: 'kraft' }, { day: 9, time: 'xx', kind: 'yoga' }] } },
		{ id: 'u4', email: 'd@example.at', goal_log: [{ from: '2000-01-03', kraft: 1, zone2: 10 }] }
	];
	out.sessions = [
		{ id: 's1', user: 'u1', template: gk.id, kind: 'kraft', phase: 'b' },
		{ id: 's2', user: 'u1', template: '', kind: 'ausdauer', phase: '' },
		{ id: 's3', user: 'u2', template: mi.id, kind: 'ausdauer', title: 'Eigener Titel' }
	];
	return out;
}

const up = (out) => runMigration(FILE, fakeApp(out), { DateImpl: FixedDate });
const down = (out) => runMigration(FILE, fakeApp(out), { down: true, DateImpl: FixedDate });
const tpl = (out, key) => out.templates.find((t) => t.key === key);
const user = (out, id) => out.users.find((u) => u.id === id);
const block = (t, id) => t.blocks.find((b) => b.id === id);

/** Wie der alte Client die Vorlage in der Einheit sieht. */
const oldView = (t, phase, exercises) => {
	const r = resolveTemplate(t, phase, exercises);
	return { totalMin: r.totalMin, items: r.blocks.flatMap((b) => b.items.map(({ id, block, key, type, group, sets, reps, rest, seconds }) => ({ id, block, key, type, group, sets, reps, rest, seconds }))) };
};

test('Fall 1: eigene Kopie in Phase b wird Routine im Format 2, Altstand in legacy', () => {
	const out = world();
	const before = structuredClone(tpl(out, 'gk.u.u1'));
	up(out);
	const r = tpl(out, 'gk.u.u1');
	assert.equal(r.format, 2);
	assert.equal(r.id, 'own_gk');
	assert.deepEqual(r.legacy, { blocks: before.blocks });
	assert.deepEqual(r.phases, before.phases);
	assert.equal(r.name, before.name);
	assert.deepEqual(r.blocks.map((b) => [b.id, b.type, b.optional]), [['warm', 'cardio', false], ['prep', 'check', false], ['kraft', 'sets', false], ['cardio', 'cardio', false]]);
	assert.deepEqual(block(r, 'warm').cardio, { role: 'warm', zone2: false, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 });
	assert.deepEqual(block(r, 'cardio').cardio, { role: 'main', zone2: true, activity: '', watts: 0, speed_kmh: 0, incline_pct: 0 });
	assert.deepEqual(block(r, 'cardio').items, [{ id: 'cardio-z2-0', exercise: 'z2', seconds: 1800 }]);
	assert.equal(block(r, 'cardio').minutes, 30);
	assert.deepEqual(block(r, 'warm').items, [{ id: 'warm-warm-0', exercise: 'warm', seconds: 600 }]);
	const kraft = block(r, 'kraft');
	assert.equal(kraft.minutes, 30);
	assert.ok(kraft.items.every((i) => i.sets === 3));
	assert.deepEqual(kraft.items[0], { id: 'kraft-bp-0', exercise: 'bp', group: 'A', sets: 3, reps: '12–15' });
	assert.deepEqual(kraft.items[1], { id: 'kraft-lz-1', exercise: 'lz', group: 'A', sets: 3, reps: '12–15', rest: 75 });
	assert.deepEqual(kraft.items.map((i) => [i.group || '', i.rest || 0]), [['A', 0], ['A', 75], ['B', 0], ['B', 75], ['C', 0], ['C', 60], ['D', 60]]);
	assert.deepEqual(block(r, 'prep').items[0], { id: 'prep-ar-0', exercise: 'ar', sets: 1, reps: '15' });
	assert.ok(r.blocks.every((b) => !JSON.stringify(b).includes('phase.')));
});

test('Fall 1: Ausdauer-Routine angelegt, weitere eigene Vorlage umgewandelt, fremde unberührt', () => {
	const out = world();
	const other = structuredClone(tpl(out, 'gk.u.u9'));
	up(out);
	const mi = tpl(out, 'mi.u.u1');
	assert.ok(mi, 'mi.u.u1 angelegt');
	assert.equal(mi.user, 'u1');
	assert.equal(mi.kind, 'ausdauer');
	assert.equal(mi.name, 'Mittwoch · Ausdauer');
	assert.equal(mi.format, 2);
	assert.deepEqual(mi.legacy, { created: true });
	assert.deepEqual(mi.blocks.map((b) => [b.id, b.type, b.optional]), [['warm', 'cardio', true], ['prep', 'check', true], ['cardio', 'cardio', false]]);
	assert.equal(block(mi, 'cardio').items[0].seconds, 2700);
	const x = tpl(out, 'mi2.u.u1');
	assert.equal(x.format, 2);
	assert.ok(Array.isArray(x.legacy.blocks));
	assert.equal(block(x, 'warm').optional, true);
	// Andere Nutzer bekommen nur ihre eigenen Kopien; u9 existiert nicht als Nutzer.
	assert.deepEqual(tpl(out, 'gk.u.u9'), other);
	assert.ok(!tpl(out, 'mi.u.u9'));
	// Globale Vorlagen bleiben im Format 1.
	assert.ok(out.templates.filter((t) => !t.user).every((t) => !t.format && !t.legacy));
});

test('Fall 1: goal_log aus phase_log mit den Phasen der eigenen Kopie, Plan-Einträge mit Routine', () => {
	const out = world();
	up(out);
	const u = user(out, 'u1');
	assert.deepEqual(u.goal_log, [{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: '2026-11-23', kraft: 2, zone2: 60 }]);
	assert.deepEqual(u.phase_log, [{ phase: 'b', from: '2026-11-23' }], 'phase_log bleibt');
	const gk = tpl(out, 'gk.u.u1').id;
	const mi = tpl(out, 'mi.u.u1').id;
	assert.deepEqual(u.notify, { ...NOTIFY, plan: [
		{ day: 1, time: '16:00', kind: 'kraft', routine: gk, optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routine: mi, optional: true },
		{ day: 5, time: '16:00', kind: 'kraft', routine: gk, optional: false }
	] });
});

test('Fall 2: ohne Kopie und ohne notify: Routinen aus den Standardvorlagen in Phase a, Standardplan mit Routine', () => {
	const out = world();
	up(out);
	const gk = tpl(out, 'gk.u.u2');
	assert.equal(gk.format, 2);
	assert.deepEqual(gk.legacy, { created: true });
	assert.equal(gk.sort, 1);
	assert.ok(block(gk, 'kraft').items.every((i) => i.sets === 2));
	assert.equal(block(gk, 'cardio').items[0].seconds, 1680);
	const u = user(out, 'u2');
	assert.deepEqual(u.notify, { plan: DEFAULT_PLAN.map((e) => ({ ...e, routine: tpl(out, e.kind === 'kraft' ? 'gk.u.u2' : 'mi.u.u2').id, optional: e.kind === 'ausdauer' })) });
	assert.equal(u.notify.tz, undefined, 'tz wird nicht ergänzt');
	assert.deepEqual(u.goal_log, [{ from: '2000-01-03', kraft: 2, zone2: 56 }]);
});

test('Fall 3: drei Krafttage im Plan – neues Soll ab dem aktuellen Montag; ungültige Einträge bleiben', () => {
	const out = world();
	up(out);
	const u = user(out, 'u3');
	assert.deepEqual(u.goal_log, [{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: '2026-11-30', kraft: 3, zone2: 84 }]);
	assert.deepEqual(u.notify.plan[3], { day: 9, time: 'xx', kind: 'yoga' });
	assert.ok(u.notify.plan.slice(0, 3).every((e) => e.routine === tpl(out, 'gk.u.u3').id && e.optional === false));
	assert.deepEqual(user(out, 'u4').goal_log, [{ from: '2000-01-03', kraft: 1, zone2: 10 }], 'vorhandenes goal_log bleibt');
});

test('sessions.title: Name der Vorlage, sonst Art; vorhandener Titel bleibt', () => {
	const out = world();
	up(out);
	assert.deepEqual(out.sessions.map((s) => s.title), ['Ganzkörper · Krafttag', 'Ausdauertag', 'Eigener Titel']);
});

test('Alter Client: umgewandelte Routine ergibt dieselben Items, IDs, Zeiten und dasselbe Soll', () => {
	const out = world();
	const before = structuredClone(out);
	up(out);
	const ex = out.exercises;
	assert.deepEqual(oldView(tpl(out, 'gk.u.u1'), 'b', ex), oldView(tpl(before, 'gk.u.u1'), 'b', ex));
	assert.deepEqual(oldView(tpl(out, 'gk.u.u2'), 'a', ex), oldView(tpl(before, 'gk'), 'a', ex));
	assert.deepEqual(oldView(tpl(out, 'mi.u.u1'), '', ex), oldView(tpl(before, 'mi'), '', ex));
	const own = (o, uid) => o.templates.filter((t) => !t.user || t.user === uid);
	for (const [uid, phase] of [['u1', 'b'], ['u2', 'a']]) assert.equal(legacyZone2Soll(own(out, uid), phase), legacyZone2Soll(own(before, uid), phase), uid);
});

test('Parität: 26 Wochen lang gleicht goal_log dem alten Soll aus phase_log und Vorlage', () => {
	const out = world();
	const before = structuredClone(out);
	up(out);
	for (const uid of ['u1', 'u2']) {
		const tpls = before.templates.filter((t) => !t.user || t.user === uid);
		const phaseLog = user(before, uid).phase_log || [];
		for (let w = 0; w < 26; w++) {
			const d = new Date(2026, 11, 3 - 7 * w);
			const g = goalAt(user(out, uid).goal_log, d);
			const old = goalAt([], d, { templates: tpls, phaseLog });
			assert.deepEqual(g, old, `${uid} Woche ${dayKey(weekStart(d))}`);
			assert.deepEqual([g.kraft, g.zone2], [2, legacyZone2Soll(tpls, phaseAt(phaseLog, d))]);
		}
	}
});

test('down: Ausgangszustand wiederhergestellt', () => {
	const out = world();
	// Vor der Migration gibt es weder Titel noch goal_log (Felder aus 1796745600_routines_schema.js).
	delete out.sessions[2].title;
	delete user(out, 'u4').goal_log;
	const before = structuredClone(out);
	up(out);
	down(out);
	// Leere Werte entsprechen in PocketBase einem nicht gesetzten Feld.
	const norm = (o) => JSON.parse(JSON.stringify(o, (k, v) => (v === null || v === '' || (k === 'format' && v === 0) ? undefined : v)));
	assert.deepEqual(norm(out), norm(before));
});

test('Parität: fromLegacy im Client wandelt genau wie die Migration um', () => {
	const out = world();
	const before = structuredClone(out);
	up(out);
	for (const [key, src, phase] of [['gk.u.u1', 'gk.u.u1', 'b'], ['gk.u.u2', 'gk', 'a'], ['mi.u.u1', 'mi', 'a'], ['mi2.u.u1', 'mi2.u.u1', 'b']]) {
		assert.deepEqual(fromLegacy(tpl(before, src), phase, before.exercises).blocks, tpl(out, key).blocks, key);
	}
});

test('down → up: Routinen aus der Zeit nach dem Deployment werden nicht noch einmal umgewandelt', () => {
	const out = world();
	up(out);
	const first = structuredClone(tpl(out, 'gk.u.u1'));
	const blocks = [
		{ id: 'b1', type: 'cardio', name: 'Cool-down', hint: '', optional: false, minutes: 10, cardio: { role: 'cool', zone2: false, activity: 'rad', watts: 80, speed_kmh: 0, incline_pct: 0 }, items: [{ id: 'i1', exercise: 'warm', seconds: 600 }] },
		{ id: 'b2', type: 'stretch', name: 'Dehnen', hint: '', optional: true, minutes: 1, items: [{ id: 'i2', exercise: 'dh_hb', sets: 1, hold: 30, side: true }] }
	];
	out.templates.push({ id: 'own_new', key: 'rabcdefgh.u.u1', name: 'Kraft B', kind: 'kraft', sort: 4, user: 'u1', phases: [], blocks: structuredClone(blocks), format: 2, archived: false });
	down(out);
	assert.equal(tpl(out, 'rabcdefgh.u.u1').format, 2, 'bleibt beim Daten-down stehen');
	// Das down der Schema-Migration entfernt das Feld `format`.
	for (const t of out.templates) delete t.format;
	up(out);
	const r = tpl(out, 'rabcdefgh.u.u1');
	assert.equal(r.format, 2);
	assert.deepEqual(r.blocks, blocks, 'Rolle, Zone 2, Vorgaben, Haltezeit und „weglassbar“ bleiben');
	assert.equal(r.legacy, undefined);
	assert.deepEqual(tpl(out, 'gk.u.u1').blocks, first.blocks, 'umgewandelte Kopie wieder wie beim ersten up');
	assert.deepEqual(tpl(out, 'gk.u.u1').legacy, first.legacy);
});

test('Montag der laufenden Woche in der Zeitzone des Nutzers (Lauf am Montag 00:30 Wien)', () => {
	const at = new Date(2026, 11, 7, 0, 30); // Mo 07.12. 00:30 Wien = So 06.12. 23:30 UTC
	class MondayDate extends Date {
		constructor(...a) { if (a.length) super(...a); else super(at.getTime()); }
		static now() { return at.getTime(); }
	}
	const plan = [{ day: 1, time: '16:00', kind: 'kraft' }, { day: 3, time: '16:00', kind: 'kraft' }, { day: 5, time: '16:00', kind: 'kraft' }];
	const out = world();
	out.users = [
		{ id: 'u1', email: 'a@example.at', notify: { tz: 'Europe/Vienna', plan: structuredClone(plan) } },
		{ id: 'u2', email: 'b@example.at', notify: { plan: structuredClone(plan) } },
		{ id: 'u3', email: 'c@example.at', notify: { tz: 'UTC', plan: structuredClone(plan) } },
		{ id: 'u4', email: 'd@example.at', notify: { tz: 'Mars/Olympus', plan: structuredClone(plan) } }
	];
	runMigration(FILE, fakeApp(out), { DateImpl: MondayDate });
	const from = (id) => user(out, id).goal_log.at(-1).from;
	assert.equal(from('u1'), '2026-12-07', 'Wien: schon die neue Woche, die Vorwoche bleibt unverändert');
	assert.equal(from('u2'), '2026-12-07', 'ohne tz: Europe/Vienna wie im Go-Backend');
	assert.equal(from('u3'), '2026-11-30', 'UTC: noch Sonntag');
	assert.equal(from('u4'), '2026-12-07', 'unbekannte Zone: Europe/Vienna');
	assert.deepEqual(user(out, 'u1').goal_log, [{ from: '2000-01-03', kraft: 2, zone2: 56 }, { from: '2026-12-07', kraft: 3, zone2: 84 }]);
});
