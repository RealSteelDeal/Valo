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
import { shoulderWarning } from '../../src/lib/exercises.js';
import { STRESS_KEYS, LEGACY_SHOULDER } from '../../src/lib/coach.js';
import { stressOf, TRACKING, KRAFT_PATTERNS } from '../../src/lib/exercises.js';
import { MUSCLE_KEYS } from '../../src/lib/muscles.js';
import { validGear } from '../../src/lib/gear.js';
import { ACTIVITIES as CARDIO_ACTIVITIES } from '../../src/lib/cardio.js';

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
	const out = loadSeed({ before: '1798819801_routine_names.js' });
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
			// Die Migration schrieb das Soll von damals: 2 × cardio_min der Phase (ohne Aufwärmen; seit 7. 12. 2026
			// zählt der Rückfall ohne goal_log auch das Aufwärmen, gespeicherte goal_log bleiben unverändert).
			const kraft = tpls.filter((t) => t.kind === 'kraft' && t.phases?.length).sort((a, b) => (b.user ? 1 : 0) - (a.user ? 1 : 0))[0];
			const key = phaseAt(phaseLog, d);
			const phase = kraft.phases.find((p) => p.key === key) || kraft.phases[0];
			assert.deepEqual([g.kraft, g.zone2], [2, 2 * phase.cardio_min], `${uid} Woche ${dayKey(weekStart(d))}`);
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

// Trainer-Paket: Muster, Hauptmuskel und Belastung (1796918400) sowie 7 neue Übungen (1796918500).
const BEFORE = ['1764230500_seed_plan.js', '1795795200_exercise_help.js', '1796227200_cardio_alternatives.js', '1796745700_exercise_catalog.js'];
const TRAITS = {
	warm: ['cardio', 'ganzkoerper', []], z2: ['cardio', 'ganzkoerper', []],
	ar: ['schulterpflege', 'rotatoren', []], pa: ['schulterpflege', 'ruecken_oben', []], fp: ['schulterpflege', 'ruecken_oben', ['abd_er']],
	bp: ['knie', 'quadrizeps', []], gs: ['knie', 'quadrizeps', ['deep_knee']], bst: ['bein_iso', 'quadrizeps', []],
	lz: ['zug_v', 'ruecken_lat', ['overhead']], lzk: ['zug_v', 'ruecken_lat', ['overhead']], kz: ['zug_v', 'ruecken_lat', ['overhead']],
	br: ['druck_h', 'brust', []], bpk: ['druck_h', 'brust', []], lse: ['druck_h', 'brust', ['hand_support']],
	ru: ['zug_h', 'ruecken_oben', []], rmb: ['zug_h', 'ruecken_oben', []], kr: ['zug_h', 'ruecken_oben', ['hand_support']],
	bi: ['arm', 'bizeps', []], bim: ['arm', 'bizeps', []], kc: ['arm', 'bizeps', []],
	tr: ['arm', 'trizeps', []], tpe: ['arm', 'trizeps', []], trm: ['arm', 'trizeps', []],
	hy: ['huefte', 'gesaess', ['loaded_flexion']], rsm: ['rumpf', 'ruecken_unten', ['loaded_flexion']],
	bd: ['rumpf', 'bauch', ['hand_support']], plk: ['rumpf', 'bauch', ['hand_support']],
	dh_hb: ['dehnen', 'hueftbeuger', []], dh_bb: ['dehnen', 'beinbeuger', []], dh_wa: ['dehnen', 'waden', []], dh_ge: ['dehnen', 'gesaess', []]
};
const NEW7 = {
	bbm: ['bein_iso', 'beinbeuger', [], ['beinbeuger'], 'weight_reps', ['hy', 'gb']],
	wh: ['bein_iso', 'waden', [], ['waden'], 'weight_reps', []],
	gb: ['huefte', 'gesaess', [], ['gesaess', 'beinbeuger'], 'weight_reps', ['hy', 'bbm']],
	ssk: ['knie', 'quadrizeps', ['deep_knee'], ['quadrizeps', 'gesaess'], 'weight_reps', ['bp', 'gs']],
	pp: ['rumpf', 'bauch', [], ['bauch'], 'weight_reps', ['plk', 'bd']],
	db: ['rumpf', 'bauch', [], ['bauch'], 'bodyweight', ['bd', 'plk']],
	rf: ['schulterpflege', 'ruecken_oben', [], ['ruecken_oben', 'schultern'], 'weight_reps', ['pa', 'fp']]
};

test('Traits-Migration: alle 31 vorhandenen Übungen bekommen Muster, Hauptmuskel und Belastung', () => {
	const out = { exercises: [], templates: [] };
	const app = fakeApp(out);
	for (const f of BEFORE) runMigration(f, app);
	assert.equal(out.exercises.length, 31);
	runMigration('1796918400_exercise_traits.js', app);
	assert.deepEqual(Object.keys(TRAITS).sort(), out.exercises.map((e) => e.key).sort());
	for (const e of out.exercises) assert.deepEqual([e.pattern, e.primary, e.stress], TRAITS[e.key], e.key);
});

test('Katalog 2: 7 neue Übungen mit eigenen Feldern, Hilfe und bekannten Alternativen; down entfernt sie', () => {
	const out = { exercises: [], templates: [] };
	const app = fakeApp(out);
	for (const f of [...BEFORE, '1796918400_exercise_traits.js']) runMigration(f, app);
	const altBefore = Object.fromEntries(out.exercises.map((e) => [e.key, structuredClone(e.alternatives)]));
	runMigration('1796918500_exercise_catalog_2.js', app);
	assert.equal(out.exercises.length, 38);
	const by = Object.fromEntries(out.exercises.map((e) => [e.key, e]));
	for (const [key, [pattern, primary, stress, muscles, tracking, alternatives]] of Object.entries(NEW7)) {
		const e = by[key];
		assert.deepEqual([e.kind, e.pattern, e.primary, e.stress, e.muscles, e.tracking, e.alternatives], ['kraft', pattern, primary, stress, muscles, tracking, alternatives], key);
		assert.ok(e.help.ausfuehrung.length >= 3, key);
		assert.ok(e.help.schulter.trim(), key);
		assert.ok(e.help.geraet.trim() && e.hint.trim() && e.help.fehler.length, key);
		assert.deepEqual(e.help.alternativen, []);
		assert.ok(e.alternatives.every((k) => by[k]), key);
	}
	for (const [k, alt] of Object.entries(altBefore)) assert.deepEqual(by[k].alternatives, alt, `${k}: Alternativen unverändert`);
	// Alle 38: Muster und Hauptmuskel, Hauptmuskel unter den Muskeln
	for (const e of out.exercises) {
		assert.ok(e.pattern && e.primary, e.key);
		assert.ok(e.muscles.includes(e.primary), e.key);
		assert.ok(e.stress.every((t) => STRESS_KEYS.includes(t)), e.key);
	}
	// Schulter-Schutz: nichts über Kopf, keine Dips, nichts hinter dem Nacken, kein breites Drücken, keine tiefe Brustdehnung
	assert.ok(!out.exercises.some((e) => e.pattern === 'druck_v'));
	assert.ok(!out.exercises.some((e) => e.stress.some((t) => ['dips', 'behind_neck', 'wide_press', 'deep_chest_stretch', 'overhead_press'].includes(t))));
	for (const e of out.exercises) assert.equal(shoulderWarning(e.name), '', e.name);

	// down: gelöscht, mit Sätzen nur archiviert
	const keep = { ...app, delete: (r) => { if (r.get('key') === 'gb') throw new Error('Pflicht-Relation'); app.delete(r); } };
	runMigration('1796918500_exercise_catalog_2.js', keep, { down: true });
	assert.equal(out.exercises.length, 32);
	assert.equal(out.exercises.find((e) => e.key === 'gb').archived, true);
});

// Katalog 3 (1797091200) und Cardio draußen (1797091300).
const UPTO2 = [...BEFORE, '1796918400_exercise_traits.js', '1796918500_exercise_catalog_2.js'];
const K3 = '1797091200_exercise_catalog_3.js';
const K3_OLD_GEAR = {
	ar: ['kabel'], pa: ['kabel'], fp: ['kabel'], lzk: ['kabel'], ru: ['kabel'], bi: ['kabel'], tr: ['kabel'], bpk: ['kabel'], tpe: ['kabel'], pp: ['kabel'],
	bp: ['maschine'], lz: ['maschine'], br: ['maschine'], bst: ['maschine'], kz: ['maschine'], rmb: ['maschine'], bim: ['maschine'], trm: ['maschine'],
	rsm: ['maschine'], hy: ['maschine'], bbm: ['maschine'], wh: ['maschine'], rf: ['maschine'],
	gs: [['kurzhantel', 'kettlebell']], kr: [['kurzhantel', 'kettlebell']], kc: ['kurzhantel'], ssk: ['kurzhantel'],
	lse: [], bd: [], plk: [], db: [], gb: [], dh_hb: [], dh_bb: [], dh_wa: [], dh_ge: []
};
const K3_AVOID = ['lh_bank', 'lh_schraeg', 'ma_mp_bank', 'kh_bank', 'kh_schraeg', 'kh_fly', 'kb_crossover', 'ma_butterfly', 'lh_schulter', 'kh_schulter', 'ma_schulter', 'lh_landmine', 'eg_pike', 'kt_getup', 'eg_dips', 'eg_bankdips', 'ma_dips'];
const K3_ASK = ['lh_kniebeuge', 'lh_front', 'lh_goodm', 'lh_ausfall', 'ma_mp_kb', 'sz_french', 'kh_trizeps_ok', 'kb_armzug', 'kb_crunch', 'eg_klimmzug', 'eg_beinheben', 'eg_ls_ab', 'eg_trizeps', 'eg_klimm_neg', 'eg_hampelmann', 'ba_fp', 'ba_latzug'];
const K3_FLEX = ['lh_kreuz', 'lh_rdl', 'lh_goodm', 'lh_rudern', 'kh_rdl', 'kh_farmer', 'kb_crunch', 'ma_bauch', 'eg_beinheben', 'eg_crunch', 'eg_twist', 'eg_rdl1', 'eg_hollow', 'eg_radcrunch', 'kt_swing'];
const K3_AXIAL = ['lh_kniebeuge', 'lh_front', 'lh_kreuz', 'lh_goodm', 'lh_schulter', 'lh_ausfall', 'kh_farmer', 'ma_hack', 'ma_waden_st', 'ma_mp_kb', 'kt_getup'];
const NEUTRAL = 'Bei einer Schulter-Einschränkung vorher mit dem Behandlungsteam klären.';
const sorted = (a) => [...a].sort();

function k3World() {
	const out = { exercises: [], templates: [] };
	const app = fakeApp(out);
	for (const f of UPTO2) runMigration(f, app);
	return { out, app };
}

test('Katalog 3: 94 neue Übungen mit gültigen Feldern, Keys eindeutig, zusammen 132', () => {
	const { out, app } = k3World();
	const oldKeys = new Set(out.exercises.map((e) => e.key));
	runMigration(K3, app);
	assert.equal(out.exercises.length, 132);
	const fresh = out.exercises.filter((e) => !oldKeys.has(e.key));
	assert.equal(fresh.length, 94);
	const keys = out.exercises.map((e) => e.key);
	assert.equal(new Set(keys).size, 132);
	const names = out.exercises.map((e) => e.name);
	assert.equal(new Set(names).size, 132, 'Namen eindeutig');
	const by = Object.fromEntries(out.exercises.map((e) => [e.key, e]));
	for (const e of fresh) {
		assert.match(e.key, /^(lh|sz|kh|kb|ma|eg|kt|ba)_[a-z0-9_]{2,13}$/, e.key);
		assert.ok(e.key.length <= 16, e.key);
		if (['ba_ar', 'ba_pa', 'ba_fp'].includes(e.key)) assert.equal(e.kind, 'schulter', e.key);
		else assert.equal(e.kind, 'kraft', e.key);
		if (e.pattern === '') assert.equal(e.primary, 'ganzkoerper', e.key);
		else if (e.pattern === 'schulterpflege') assert.ok(['kh_revfly', 'ba_ar', 'ba_pa', 'ba_fp'].includes(e.key), e.key);
		else assert.ok(KRAFT_PATTERNS.some((p) => p.key === e.pattern), `${e.key}: ${e.pattern}`);
		if (e.primary === 'ganzkoerper') assert.equal(e.pattern, '', e.key);
		assert.ok(e.muscles.includes(e.primary), e.key);
		assert.ok(e.muscles.every((m) => MUSCLE_KEYS.includes(m)), e.key);
		assert.ok(e.stress.every((t) => STRESS_KEYS.includes(t)), e.key);
		assert.equal(new Set(e.stress).size, e.stress.length, e.key);
		assert.ok(TRACKING.some((t) => t.key === e.tracking), e.key);
		assert.ok(Array.isArray(e.gear), e.key);
		assert.deepEqual(validGear(e.gear), e.gear, e.key);
		assert.ok(e.name.length >= 2 && e.name.length <= 60, e.key);
		assert.ok(e.hint.length <= 300, e.key);
		assert.ok(e.help.geraet.trim() && e.help.schulter.trim(), e.key);
		assert.ok(e.help.ausfuehrung.length >= 3 && e.help.ausfuehrung.length <= 5, e.key);
		assert.ok(e.help.fehler.length >= 2 && e.help.fehler.length <= 3, e.key);
		assert.deepEqual(e.help.alternativen, []);
		assert.equal(e.alternatives.length, 2, e.key);
		assert.ok(e.alternatives.every((k) => by[k] && k !== e.key), e.key);
		assert.equal(e.archived, false);
		// Die Namens-Ableitung fügt nichts hinzu: Belastung aus den Daten = Belastung im Client
		assert.deepEqual(sorted(stressOf(e)), sorted(e.stress), e.key);
		assert.ok(JSON.stringify(e.help).length < 20000 && JSON.stringify(e.gear).length < 1000, e.key);
	}
	// Erfassungsarten der 94: 58 Gewicht × Wdh, 30 nur Wdh, 6 Zeit
	const count = (t) => fresh.filter((e) => e.tracking === t).length;
	assert.deepEqual([count('weight_reps'), count('bodyweight'), count('time')], [58, 30, 6]);
	assert.equal(fresh.filter((e) => e.gear.length === 0).length, 27);
});

test('Katalog 3: Meiden, Hinweis und Rücken-Belastungen genau wie festgelegt', () => {
	const { out, app } = k3World();
	const oldKeys = new Set(out.exercises.map((e) => e.key));
	runMigration(K3, app);
	const fresh = out.exercises.filter((e) => !oldKeys.has(e.key));
	const has = (e, list) => e.stress.some((t) => list.includes(t));
	const avoid = fresh.filter((e) => has(e, LEGACY_SHOULDER.avoid)).map((e) => e.key);
	assert.deepEqual(sorted(avoid), sorted(K3_AVOID));
	for (const e of fresh.filter((x) => K3_AVOID.includes(x.key))) assert.ok(e.help.schulter.startsWith(NEUTRAL), e.key);
	const ask = fresh.filter((e) => !has(e, LEGACY_SHOULDER.avoid) && has(e, LEGACY_SHOULDER.ask)).map((e) => e.key);
	assert.deepEqual(sorted(ask), sorted(K3_ASK));
	assert.deepEqual(sorted(fresh.filter((e) => e.stress.includes('loaded_flexion')).map((e) => e.key)), sorted(K3_FLEX));
	assert.deepEqual(sorted(fresh.filter((e) => e.stress.includes('axial_load')).map((e) => e.key)), sorted(K3_AXIAL));
	assert.deepEqual(sorted(fresh.filter((e) => e.stress.includes('impact')).map((e) => e.key)), ['eg_burpee', 'eg_hampelmann']);
	assert.ok(!fresh.some((e) => e.stress.includes('behind_neck')));
	// Stütz auf den Händen bei Eigengewicht-Drücken
	for (const e of fresh.filter((x) => ['druck_h', 'druck_v'].includes(x.pattern) && x.key.startsWith('eg_'))) assert.ok(e.stress.includes('hand_support'), e.key);
	// kein Name mit „Überkopf“ oder „Nacken“
	assert.ok(!fresh.some((e) => /überkopf|nacken/i.test(e.name)));
});

test('Katalog 3: die 38 bisherigen bekommen nur gear, sonst bleibt alles', () => {
	const { out, app } = k3World();
	const before = structuredClone(out.exercises);
	runMigration(K3, app);
	const by = Object.fromEntries(out.exercises.map((e) => [e.key, e]));
	for (const old of before) {
		const now = by[old.key];
		const { gear, ...rest } = now;
		assert.deepEqual(rest, old, `${old.key}: unverändert`);
		if (old.key === 'warm' || old.key === 'z2') assert.equal(gear, undefined, old.key);
		else assert.deepEqual(gear, K3_OLD_GEAR[old.key], old.key);
	}
	assert.equal(Object.keys(K3_OLD_GEAR).length, 36);
	// Vorlagen und Routinen bleiben unberührt
	assert.ok(!out.templates.some((t) => JSON.stringify(t).includes('"gear"')));
});

test('Katalog 3: erneutes up legt nichts doppelt an; down archiviert Benutztes, löscht den Rest, entfernt gear', () => {
	const { out, app } = k3World();
	runMigration(K3, app);
	runMigration(K3, app);
	assert.equal(out.exercises.length, 132);
	const id = (k) => out.exercises.find((e) => e.key === k).id;
	out.set_logs = [{ id: 's1', exercise: id('lh_bank'), kg: 60, reps: 8 }];
	out.templates.push({ id: 'r1', key: 'r1.u.u1', user: 'u1', blocks: [{ id: 'kraft', type: 'sets', items: [{ id: 'i1', exercise: 'eg_kniebeuge', sets: 3 }] }] });
	let removed = '';
	const tracked = { ...app, findCollectionByNameOrId: (n) => ({ name: n, fields: { removeByName: (f) => { removed = f; } } }) };
	runMigration(K3, tracked, { down: true });
	assert.equal(removed, 'gear');
	assert.equal(out.exercises.length, 40);
	const archived = out.exercises.filter((e) => e.archived).map((e) => e.key).sort();
	assert.deepEqual(archived, ['eg_kniebeuge', 'lh_bank']);
	// Löschen scheitert (z. B. Relation): archivieren statt abbrechen
	const w = k3World();
	runMigration(K3, w.app);
	const stubborn = { ...w.app, findCollectionByNameOrId: (n) => ({ name: n, fields: { removeByName() {} } }), delete: (r) => { if (r.get('key') === 'kh_bank') throw new Error('Relation'); w.app.delete(r); } };
	runMigration(K3, stubborn, { down: true });
	assert.equal(w.out.exercises.length, 39);
	assert.equal(w.out.exercises.find((e) => e.key === 'kh_bank').archived, true);
});

test('Cardio draußen: up ergänzt gehen und laufen, down schreibt sie auf das Laufband um', () => {
	const out = { cardio_logs: [{ id: 'c1', device: 'gehen' }, { id: 'c2', device: 'laufen' }, { id: 'c3', device: 'rad' }] };
	const field = { values: ['crosstrainer', 'rad', 'laufband', 'gemischt', 'laufband_gehen', 'laufband_laufen', 'rudern', 'stepper'] };
	const app = { ...fakeApp(out), findCollectionByNameOrId: (n) => ({ name: n, fields: { getByName: (f) => (f === 'device' ? field : {}) } }) };
	runMigration('1797091300_cardio_outdoor.js', app);
	assert.deepEqual(field.values.slice(-2), ['gehen', 'laufen']);
	assert.equal(field.values.length, 10);
	runMigration('1797091300_cardio_outdoor.js', app, { down: true });
	assert.deepEqual(out.cardio_logs.map((c) => c.device), ['laufband_gehen', 'laufband_laufen', 'rad']);
	assert.equal(field.values.length, 8);
	assert.ok(!field.values.includes('gehen') && !field.values.includes('laufen'));
	for (const a of ['gehen', 'laufen']) assert.ok(CARDIO_ACTIVITIES.some((c) => c.key === a), a);
});

test('Routinennamen „Bereich · Schwerpunkt“: Vorlagen und alte Vorgabenamen, ohne Dubletten; down nur Vorlagen und Kopien', () => {
	const out = loadSeed({ before: '1798819801_routine_names.js' });
	out.templates.push(
		{ id: 'a1', user: 'u1', key: 'gk.u.u1', name: 'Ganzkörper · Krafttag', kind: 'kraft' },
		{ id: 'a2', user: 'u1', key: 'mi.u.u1', name: 'Mittwoch · Ausdauer', kind: 'ausdauer' },
		{ id: 'a3', user: 'u1', key: 'r1.u1', name: 'Ganzkörper A · Knie', kind: 'kraft' },
		{ id: 'a4', user: 'u1', key: 'r2.u1', name: 'Ganzkörper B · Hüfte', kind: 'kraft' },
		{ id: 'a5', user: 'u1', key: 'r3.u1', name: 'Mein Rücken', kind: 'kraft' },
		{ id: 'b1', user: 'u2', key: 'mi.u.u2', name: 'Mittwoch · Ausdauertag', kind: 'ausdauer' },
		{ id: 'b2', user: 'u2', key: 'r4.u2', name: 'Ausdauer', kind: 'ausdauer' },
		{ id: 'b3', user: 'u2', key: 'r5.u2', name: 'Ganzkörper A · Knie', kind: 'kraft', archived: true }
	);
	const name = (id) => out.templates.find((t) => t.id === id).name;
	const global = (key) => out.templates.find((t) => !t.user && t.key === key).name;
	runMigration('1798819801_routine_names.js', fakeApp(out));
	assert.equal(global('gk'), 'Ganzkörper · Kraft');
	assert.equal(global('mi'), 'Ausdauer');
	assert.deepEqual(['a1', 'a2', 'a3', 'a4', 'a5'].map(name), ['Ganzkörper · Kraft', 'Ausdauer', 'Ganzkörper · Beine', 'Ganzkörper · Rücken', 'Mein Rücken']);
	assert.equal(name('b1'), 'Mittwoch · Ausdauertag', 'u2 hat schon eine Routine „Ausdauer“');
	assert.equal(name('b3'), 'Ganzkörper A · Knie', 'archiviert bleibt');
	runMigration('1798819801_routine_names.js', fakeApp(out), { down: true });
	assert.equal(global('gk'), 'Ganzkörper · Krafttag');
	assert.equal(global('mi'), 'Mittwoch · Ausdauer');
	assert.deepEqual(['a1', 'a2', 'a3', 'a4', 'b2'].map(name), ['Ganzkörper · Krafttag', 'Mittwoch · Ausdauer', 'Ganzkörper · Beine', 'Ganzkörper · Rücken', 'Ausdauer']);
});

test('Ausdauer in 5er-Schritten: Vorlage Phase a 30/20, eigene Format-2-Routinen gerundet, archivierte bleiben; down nur Vorlage', () => {
	const out = loadSeed({ before: '1798819901_cardio_five.js' });
	const cardio = (sec, minutes) => ({ id: 'z', type: 'cardio', minutes, items: [{ exercise: 'z2', seconds: sec }] });
	out.templates.push(
		{ id: 'o1', user: 'u1', key: 'gk.u.u1', name: 'Ganzkörper · Kraft', kind: 'kraft', format: 2, blocks: [cardio(600, 10), { id: 'kraft', type: 'sets', items: [] }, cardio(1680, 28)] },
		{ id: 'o2', user: 'u1', key: 'mi.u.u1', name: 'Ausdauer', kind: 'ausdauer', format: 2, blocks: [cardio(2700, 45), cardio(130, 2)] },
		{ id: 'o3', user: 'u1', key: 'x.u1', name: 'Alt', kind: 'kraft', format: 2, archived: true, blocks: [cardio(1680, 28)] }
	);
	const gk = () => out.templates.find((t) => !t.user && t.key === 'gk');
	const phaseA = () => (typeof gk().phases === 'string' ? JSON.parse(gk().phases) : gk().phases).find((p) => p.key === 'a');
	const blocks = (id) => { const b = out.templates.find((t) => t.id === id).blocks; return typeof b === 'string' ? JSON.parse(b) : b; };
	assert.deepEqual([phaseA().kraft_min, phaseA().cardio_min], [22, 28]);
	runMigration('1798819901_cardio_five.js', fakeApp(out));
	assert.deepEqual([phaseA().kraft_min, phaseA().cardio_min], [20, 30]);
	assert.deepEqual(blocks('o1').filter((b) => b.type === 'cardio').map((b) => [b.items[0].seconds, b.minutes]), [[600, 10], [1800, 30]]);
	assert.deepEqual(blocks('o2').map((b) => [b.items[0].seconds, b.minutes]), [[2700, 45], [300, 5]], 'mindestens 5 min');
	assert.equal(blocks('o3')[0].items[0].seconds, 1680, 'archiviert bleibt');
	runMigration('1798819901_cardio_five.js', fakeApp(out), { down: true });
	assert.deepEqual([phaseA().kraft_min, phaseA().cardio_min], [22, 28]);
	assert.equal(blocks('o1')[2].items[0].seconds, 1800, 'eigene Werte bleiben gerundet');
});
