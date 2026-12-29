import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
	primaryOf, musclesOf, creditByMuscle, creditByGroup, routineVolume, planVolume, entriesVolume, avgVolume, volumeRows, fmtSets, COUNTED, GROUPS, volumeLines, asWeek, lastByGroup, recencyLevel, recencyText
} from '../../src/lib/volume.js';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';

const seed = loadSeed();
const { exercises } = seed;
const ex = (key) => exercises.find((e) => e.key === key);

// Eigene Routinen wie nach der Daten-Migration (Phase b = 3 Sätze)
function migrated(phase = 'b') {
	const out = loadSeed();
	out.users = [{ id: 'u1', phase_log: phase === 'a' ? [] : [{ phase, from: '2000-01-03' }] }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	return out.templates.filter((t) => t.user === 'u1');
}
const own = migrated('b');
const kraft = own.find((t) => t.kind === 'kraft');
const ausdauer = own.find((t) => t.kind === 'ausdauer');
const opts = { phaseKey: 'b' };

const routine = (id, items, kind = 'kraft') => ({
	id, name: id, kind, format: 2, user: 'u1',
	blocks: [{ id: 'kraft', type: 'sets', name: 'Kraft', optional: false, minutes: 30, items: items.map(([exercise, sets], i) => ({ id: `i${i}`, exercise, sets, reps: '10–12' })) }]
});

test('primaryOf: primary nur aus muscles, sonst der erste Muskel; Ganzkörper zählt nicht', () => {
	assert.equal(primaryOf({ muscles: ['brust', 'trizeps'], primary: 'trizeps' }), 'trizeps');
	assert.equal(primaryOf({ muscles: ['brust', 'trizeps'], primary: 'bizeps' }), 'brust');
	assert.equal(primaryOf({ muscles: ['ganzkoerper'] }), '');
	assert.equal(primaryOf({ muscles: [] }), '');
	assert.equal(primaryOf(null), '');
	assert.deepEqual(musclesOf(ex('hy')), { primary: 'gesaess', secondary: ['ruecken_unten', 'beinbeuger'] });
	// Rückfall ohne Feld primary (Katalog-Cache eines älteren Stands)
	assert.deepEqual(musclesOf({ ...ex('hy'), primary: '' }), { primary: 'ruecken_unten', secondary: ['gesaess', 'beinbeuger'] });
	assert.equal(COUNTED.length, 14);
	assert.equal(GROUPS.length, 6);
});

test('creditByMuscle und creditByGroup: Haupt 1, Neben 0,5, je Gruppe höchstens einmal', () => {
	assert.deepEqual(creditByMuscle(ex('br'), 3), { brust: 3, trizeps: 1.5, schultern: 1.5 });
	// Hyperextension: Hauptmuskel Gesäß; der untere Rücken zählt halb in Rücken und Rumpf
	assert.deepEqual(creditByGroup(ex('hy'), 2), { ruecken: 1, beine: 2, rumpf: 1 });
	// mit Rückfall muscles[0] = unterer Rücken; Beine nur einmal trotz zwei Nebenmuskeln
	assert.deepEqual(creditByGroup({ ...ex('hy'), primary: '' }, 2), { ruecken: 2, beine: 1, rumpf: 2 });
	assert.deepEqual(creditByGroup(ex('br'), 0), {});
});

test('routineVolume: migrierte Standardroutine Phase b', () => {
	const v = routineVolume(kraft, exercises, opts);
	assert.equal(v.total, 21);
	assert.equal(v.items.length, 7);
	assert.equal(v.groups.brust, 3);
	assert.equal(v.groups.ruecken, 7.5); // lz 3 + ru 3 + hy 0,5 × 3
	assert.equal(v.groups.rumpf, 1.5);
	assert.equal(v.groups.beine, 6); // bp 3 + hy 3, Beinbeuger derselben Gruppe nicht noch einmal
	assert.deepEqual(v.items.find((i) => i.key === 'lz'), { key: 'lz', sets: 3, primary: 'ruecken_lat', pattern: 'zug_v' });
	// Format 1 (Standardvorlage) ergibt dasselbe
	assert.deepEqual(routineVolume(seed.templates.find((t) => t.key === 'gk'), exercises, opts).groups, v.groups);
	// Unbekannte Übung zählt nur in total
	assert.deepEqual(routineVolume(routine('x', [['gibtsnicht', 2], ['bi', 3]]), exercises, opts), {
		muscles: { bizeps: 3 }, groups: { arme: 3 }, core: 0, total: 5,
		items: [{ key: 'gibtsnicht', sets: 2, primary: '', pattern: '' }, { key: 'bi', sets: 3, primary: 'bizeps', pattern: 'arm' }]
	});
});

const PLAN = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: kraft.id, optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: ausdauer.id },
	{ day: 5, time: '16:00', kind: 'kraft', routine: kraft.id, optional: false }
];

test('planVolume: Standardplan, Rumpf-Tag nur mit Rumpf-Übung', () => {
	const v = planVolume(PLAN, own, exercises, opts);
	assert.equal(v.kraftDays, 2);
	assert.deepEqual(v.groups.brust, { sets: 6, days: 2 });
	assert.equal(v.groups.rumpf.sets, 3); // Gutschrift über die Hyperextension …
	assert.equal(v.groups.rumpf.days, 0); // … macht keinen Rumpf-Tag
	assert.equal(v.days.length, 2);
	assert.deepEqual(planVolume(PLAN, own, exercises, { ...opts, includeBonus: true }).groups, v.groups); // Ausdauer ohne Übungsblock
	const list = [routine('k', [['br', 3], ['ru', 3]]), routine('rp', [['plk', 3], ['bp', 3]])];
	const plan2 = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'k', optional: false }, { day: 5, time: '16:00', kind: 'kraft', routine: 'rp', optional: false }];
	assert.deepEqual(planVolume(plan2, list, exercises, opts).groups.rumpf, { sets: 3, days: 1 });
	// Rückenstrecker (Muster Rumpf, Hauptmuskel unterer Rücken) macht einen Rumpf-Tag
	assert.equal(planVolume([plan2[0]], [routine('k', [['rsm', 2]])], exercises, opts).groups.rumpf.days, 1);
});

test('planVolume: Ausdauer-Routine mit Übungsblock zählt, Bonus nur mit includeBonus', () => {
	const list = [routine('k', [['br', 3]]), routine('am', [['plk', 2]], 'ausdauer')];
	const plan = [{ day: 1, time: '16:00', kind: 'kraft', routine: 'k', optional: false }, { day: 3, time: '08:00', kind: 'ausdauer', routine: 'am' }];
	assert.equal(planVolume(plan, list, exercises, opts).kraftDays, 1);
	const all = planVolume(plan, list, exercises, { ...opts, includeBonus: true });
	assert.equal(all.kraftDays, 2);
	assert.deepEqual(all.groups.rumpf, { sets: 2, days: 1 });
	assert.equal(planVolume([{ ...plan[1], optional: false }], list, exercises, opts).total, 2);
});

test('planVolume: zwei Einträge am selben Tag (Altdaten) zählen als ein Tag', () => {
	const plan = [PLAN[0], { day: 1, time: '18:00', kind: 'kraft', routine: kraft.id, optional: false }];
	const v = planVolume(plan, own, exercises, opts);
	assert.deepEqual(v.groups.brust, { sets: 6, days: 1 });
	assert.equal(v.kraftDays, 1);
	assert.equal(v.days.length, 2);
});

test('Schwerpunkt: Minimum über die Einheiten, je Einheit eine Übung höchstens einmal', () => {
	const arme = planVolume([{ day: 1, kind: 'kraft', routine: 'a', optional: false }], [routine('a', [['bi', 5], ['tr', 5]])], exercises, opts);
	assert.deepEqual(arme.focus.arme, { sets: 5, unit: ['bizeps'] });
	assert.equal(arme.groups.arme.sets, 10);
	const ruecken = planVolume([{ day: 1, kind: 'kraft', routine: 'r', optional: false }], [routine('r', [['lz', 3], ['ru', 3], ['rmb', 3], ['lzk', 3]])], exercises, opts);
	assert.deepEqual(ruecken.focus.ruecken, { sets: 12, unit: ['ruecken_lat', 'ruecken_oben'] });
	const beine = planVolume([{ day: 1, kind: 'kraft', routine: 'b', optional: false }], [routine('b', [['bp', 3]])], exercises, opts);
	assert.equal(beine.focus.beine.sets, 0); // Beinbeuger fehlt
	assert.deepEqual(beine.focus.beine.unit, ['beinbeuger']);
});

// Mittwoch, 2. 12. 2026, 12:00 (Wien)
const NOW = new Date(2026, 11, 2, 12, 0);
const at = (days, h = 17) => { const d = new Date(2026, 11, 2 + days, h, 0); return d.toISOString(); };
const entry = (started, sets, pending = false) => ({ id: started, started, pending, sets: sets.map(([key, type = '']) => ({ key, kg: 50, reps: 10, seconds: 0, type, rpe: 0, failure: false })) });

test('entriesVolume: nur Arbeitssätze im Zeitraum, Outbox zählt mit', () => {
	const from = new Date(2026, 10, 30);
	const to = new Date(2026, 11, 7);
	const list = [
		entry(at(-1), [['bp', 'warmup'], ['bp'], ['bp'], ['bp', 'drop'], ['br']]),
		entry(at(0), [['br'], ['br']], true),
		entry(at(-3), [['bp'], ['bp']]) // Sonntag davor
	];
	const v = entriesVolume(list, exercises, { from, to });
	assert.deepEqual(v.groups.beine, { sets: 2, days: 1 });
	assert.deepEqual(v.muscles.quadrizeps, { sets: 2, days: 1 });
	assert.deepEqual(v.muscles.gesaess, { sets: 1, days: 1 });
	assert.deepEqual(v.groups.brust, { sets: 3, days: 2 });
	assert.equal(v.total, 5);
	assert.equal(v.kraftDays, 2);
	assert.deepEqual(v.days, [{ day: '2026-12-01' }, { day: '2026-12-02' }]);
});

test('avgVolume: nur abgeschlossene Wochen ab der ersten Einheit', () => {
	assert.equal(avgVolume([], exercises, { now: NOW }).weeks, 0);
	// nur in der laufenden Woche: keine abgeschlossene Woche
	assert.equal(avgVolume([entry(at(-1), [['br']])], exercises, { now: NOW }).weeks, 0);
	const list = [
		entry(at(-14), [['br'], ['br'], ['br'], ['br']]), // Mittwoch vor 2 Wochen
		entry(at(-6), [['br'], ['br']]), // Donnerstag Vorwoche
		entry(at(-1), [['br'], ['br'], ['br'], ['br'], ['br'], ['br']]) // laufende Woche zählt nicht
	];
	const a = avgVolume(list, exercises, { now: NOW });
	assert.equal(a.weeks, 2);
	assert.deepEqual(a.groups.brust, { sets: 3, days: 1 });
	assert.equal(a.focus.brust.sets, 3);
	// höchstens 4 Wochen
	assert.equal(avgVolume([entry(at(-70), [['br']]), ...list], exercises, { now: NOW }).weeks, 4);
	assert.equal(avgVolume([entry(at(-70), [['br']]), ...list], exercises, { now: NOW, weeks: 3 }).weeks, 3);
});

test('volumeRows: Hauptgruppen bleiben mit 0, leere übrige fallen weg, Muskelzeilen nur mit Wert', () => {
	const ist = entriesVolume([entry(at(0), [['bp'], ['bp']])], exercises, { from: new Date(2026, 10, 30), to: new Date(2026, 11, 7) });
	const rows = volumeRows({ ist, avg: { weeks: 0, muscles: {}, groups: {}, focus: {} } });
	assert.deepEqual(rows.map((r) => r.key), ['brust', 'ruecken', 'schultern', 'beine', 'rumpf']);
	const beine = rows.find((r) => r.key === 'beine');
	assert.equal(beine.ist, 2);
	assert.equal(beine.avg, null);
	assert.equal(beine.soll, null);
	assert.equal(beine.istDays, 1);
	assert.deepEqual(beine.muscles.map((m) => [m.label, m.ist]), [['Gesäß', 1], ['Oberschenkel vorne', 2]]);
	assert.equal(rows.find((r) => r.key === 'brust').ist, 0);
	const armIst = entriesVolume([entry(at(0), [['bi']])], exercises, { from: new Date(2026, 10, 30), to: new Date(2026, 11, 7) });
	assert.ok(volumeRows({ ist: armIst }).some((r) => r.key === 'arme'));
});

test('fmtSets: eine Nachkommastelle mit Komma', () => {
	assert.equal(fmtSets(4.5), '4,5');
	assert.equal(fmtSets(4), '4');
	assert.equal(fmtSets(1 / 3), '0,3');
	assert.equal(fmtSets(0), '0');
});

const lineOf = (v) => volumeLines(v).map((r) => `${r.label} ${fmtSets(r.sets)}`).join(' · ');

test('volumeLines und asWeek: Zeilen für Plan-Check und Editor', () => {
	const v = routineVolume(kraft, exercises, opts);
	// L-S11: Rumpf zählt nur Rumpf-Übungen (ganz), nicht den unteren Rücken als Nebenmuskel der Hyperextension
	assert.equal(lineOf(v), 'Brust 3 · Rücken 7,5 · Beine & Gesäß 6 · Rumpf-Übungen 0 · Arme 10,5 · Schultern 1,5');
	assert.equal(lineOf(planVolume(PLAN, own, exercises, opts)), 'Brust 6 · Rücken 15 · Beine & Gesäß 12 · Rumpf-Übungen 0 · Arme 21 · Schultern 3');
	assert.equal(lineOf({}), 'Brust 0 · Rücken 0 · Beine & Gesäß 0 · Rumpf-Übungen 0 · Arme 0 · Schultern 0');
	const rows = volumeRows({ soll: asWeek(v) });
	assert.equal(rows.find((r) => r.key === 'brust').soll, 3);
	assert.equal(rows.find((r) => r.key === 'brust').muscles[0].sollDays, 0);
});

test('Katalog 3: Burpee zählt nirgends, Mountain Climber für Bauch 1, Kreuzheben für Beine und Rücken', () => {
	assert.deepEqual(creditByMuscle(ex('eg_burpee'), 3), {});
	assert.deepEqual(creditByGroup(ex('eg_burpee'), 3), {});
	assert.deepEqual(creditByGroup(ex('eg_hampelmann'), 3), {});
	const mc = creditByMuscle(ex('eg_mountain'), 1);
	assert.equal(mc.bauch, 1);
	assert.ok(Object.entries(mc).every(([k, v]) => k === 'bauch' || v === 0.5));
	const kh = creditByGroup(ex('lh_kreuz'), 2);
	assert.ok(kh.beine > 0 && kh.ruecken > 0, JSON.stringify(kh));
});

test('L-S11: Rumpf-Übungen getrennt vom unteren Rücken, gleich gezählt wie die Rumpf-Tage', () => {
	const core = Object.values(Object.fromEntries(exercises.map((e) => [e.key, e]))).find((e) => e.pattern === 'rumpf' && e.kind === 'kraft');
	assert.ok(core, 'Rumpf-Übung im Katalog');
	const r = routine('c', [[core.key, 2], ['bp', 3]]);
	const v = routineVolume(r, exercises, opts);
	assert.equal(v.core, 2);
	const rows = volumeRows({ soll: asWeek(v) });
	const rumpf = rows.find((x) => x.key === 'rumpf');
	assert.equal(rumpf.label, 'Rumpf-Übungen (Bauch, Stütz)');
	assert.equal(rumpf.soll, 2);
	assert.deepEqual(rumpf.muscles, []);
	const plan = planVolume([{ day: 1, kind: 'kraft', routine: 'c', optional: false }, { day: 5, kind: 'kraft', routine: 'c', optional: false }], [{ ...r, id: 'c' }], exercises, opts);
	assert.deepEqual(plan.core, { sets: 4, days: 2 });
	assert.equal(volumeRows({ soll: plan }).find((x) => x.key === 'rumpf').sollDays, 2);
});

test('lastByGroup: Tage seit der letzten Belastung und Sätze in 7 Tagen; Rumpf nur mit Rumpf-Übung, nur Arbeitssätze', () => {
	const now = new Date(2026, 11, 18, 12, 0);
	const at = (ago, sets) => ({ started: new Date(2026, 11, 18 - ago, 17, 0).toISOString(), sets });
	const n = (key, count, extra = {}) => Array.from({ length: count }, () => ({ key, ...extra }));
	const core = exercises.find((x) => x.pattern === 'rumpf' || ['bauch', 'ruecken_unten'].includes(x.primary))?.key;
	const entries = [
		at(1, [...n('bp', 3), ...n('bp', 2, { type: 'warmup' })]),
		at(5, n('bp', 2)),
		at(12, core ? n(core, 2) : []),
		at(29, n('lz', 3))
	];
	const rows = lastByGroup(entries, exercises, { now });
	assert.deepEqual(rows.map((r) => r.key), GROUPS.map((g) => g.key));
	const by = Object.fromEntries(rows.map((r) => [r.key, r]));
	// Beinpresse: Hauptmuskel in „Beine & Gesäß“, gestern 3 und vor 5 Tagen 2 Arbeitssätze, Aufwärmsätze nie
	assert.deepEqual([by.beine.daysAgo, by.beine.sets7, by.beine.level], [1, 5, 1]);
	if (core) assert.deepEqual([by.rumpf.daysAgo, by.rumpf.sets7, by.rumpf.level], [12, 0, 4]);
	// älter als 28 Tage: nicht mehr dabei
	assert.deepEqual([by.brust.daysAgo, by.brust.level], [null, 4]);
	assert.equal(lastByGroup([], exercises, { now }).every((r) => r.daysAgo == null && r.sets7 === 0), true);
	// Grenze: 28 Tage sind heute und die 27 Tage davor
	const edge = (ago) => lastByGroup([at(ago, n('bp', 2))], exercises, { now }).find((r) => r.key === 'beine').daysAgo;
	assert.deepEqual([edge(27), edge(28)], [27, null]);
});

test('recencyLevel und recencyText: vier Stufen ohne Erholungsbegriff', () => {
	assert.deepEqual([0, 1, 2, 3, 4, 7, 8, 28, null].map(recencyLevel), [1, 1, 2, 2, 3, 3, 4, 4, 4]);
	assert.equal(recencyText(0), 'heute');
	assert.equal(recencyText(1), 'gestern');
	assert.equal(recencyText(3), 'vor 3\u00a0Tagen');
	assert.equal(recencyText(null), 'nicht in den letzten 4\u00a0Wochen');
	for (const d of [0, 1, 5, 20, null]) assert.doesNotMatch(recencyText(d), /erhol|bereit|frisch/i);
});
