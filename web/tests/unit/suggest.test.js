import '../helpers/tz.js';
import '../helpers/env.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { suggestPlan, starterAB, defaultTarget, compareChecks, frameOf, DAY_TEMPLATES, SPLITS, SLOT_ORDER } from '../../src/lib/suggest.js';
import { LEGACY_SHOULDER, STRESS_TAGS } from '../../src/lib/coach.js';
import { primaryOf } from '../../src/lib/volume.js';
import { stressOf } from '../../src/lib/exercises.js';
import { planSeconds } from '../../src/lib/budget.js';
import { trackingLookup } from '../../src/lib/routine.js';
import { zone2Minutes } from '../../src/lib/routine.js';
import { sourceOf } from '../../src/lib/sources.js';
import { planCheck } from '../../src/lib/plancheck.js';
import { isFloor } from '../../src/lib/ease.js';
import { loadSeed, fakeApp, runMigration } from '../helpers/seed.js';

const { exercises, templates } = loadSeed();
const NOW = new Date(2026, 11, 2, 12, 0); // Mittwoch
const PHASE = 'b';
const byKey = Object.fromEntries(exercises.map((e) => [e.key, e]));

function migrated() {
	const out = loadSeed();
	out.users = [{ id: 'u1', phase_log: [{ phase: PHASE, from: '2000-01-03' }] }];
	runMigration('1796745800_routines_data.js', fakeApp(out));
	return out.templates.filter((t) => t.user === 'u1');
}
const own = migrated();
const kraftR = own.find((t) => t.kind === 'kraft');
const ausdauerR = own.find((t) => t.kind === 'ausdauer');
const STANDARD = [
	{ day: 1, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false },
	{ day: 3, time: '08:00', kind: 'ausdauer', routine: ausdauerR.id },
	{ day: 5, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false }
];
// je 6 Einheiten der letzten 12 Wochen mit dem Standardplan
const ENTRIES = Array.from({ length: 6 }, (_, i) => ({
	started: new Date(NOW.getTime() - (i + 1) * 7 * 86400000).toISOString(),
	sets: ['bp', 'lz', 'br', 'ru', 'bi', 'tr', 'hy'].map((key) => ({ key, kg: 20, reps: 12, type: '' }))
}));
const COACH = {
	v: 1, experience: '6m_2y', work: 'sitzend', days: { kraft: 2, ausdauer: 1 }, minutes: 60, focus: ['ruecken'],
	restrictions: [LEGACY_SHOULDER], prefs: { split: 'ganzkoerper', supersets: true, likes: [], dislikes: [] }
};
const run = (coach = {}, extra = {}) =>
	suggestPlan({ coach: { ...COACH, ...coach }, profile: {}, exercises, entries: ENTRIES, current: { plan: STANDARD, list: own }, now: NOW, phaseKey: PHASE, ...extra });

const setsBlock = (r) => r.blocks.find((b) => b.type === 'sets');
// Schätzung mit der Erfassungsart aus dem Katalog (Unterarmstütz = Zeit), wie suggestPlan selbst rechnet
const secs = (r) => planSeconds(r.blocks, {}, { tracking: trackingLookup(exercises) });
const rows = (r) => setsBlock(r).items.map((it) => [it.exercise, it.group, it.sets, it.reps, it.rest]);
const keys = (r) => (setsBlock(r)?.items || []).map((it) => it.exercise);
const zone2 = (r) => r.blocks.find((b) => b.type === 'cardio' && b.cardio?.zone2);
const ids = (items) => items.map((i) => i.id);
const counted = (items) => items.filter((i) => i.cat === 'regel' || i.cat === 'plan');
const strip = (r) => ({ ...r, routines: r.routines.map((x) => ({ ...x, blocks: x.blocks.map((b) => ({ ...b, items: b.items.map(({ id, ...it }) => it) })), reasons: Object.values(x.reasons), slots: Object.values(x.slots) })), check: null, volume: null });

const TABLE_A = [['bp', 'A', 3, '8–12', undefined], ['lz', 'A', 3, '10–12', 90], ['br', 'B', 3, '10–12', undefined], ['ru', 'B', 3, '10–12', 75],
	['hy', 'C', 2, '12–15', undefined], ['plk', 'C', 2, '30–45', 60], ['tr', 'D', 3, '12–15', undefined], ['bi', 'D', 3, '12–15', 60]];
const TABLE_B = [['gs', 'A', 3, '12–15', undefined], ['rmb', 'A', 3, '10–12', 90], ['bpk', 'B', 3, '12–15', undefined], ['lzk', 'B', 3, '12–15', 75],
	['hy', 'C', 3, '12–15', undefined], ['bd', 'C', 2, '8', 60], ['trm', 'D', 2, '12–15', undefined], ['kc', 'D', 2, '12–15', 60]];

// Tabelle 5.5 des Trainer-Berichts war für 60 min gedacht; mit der realistischen Zeitschätzung (Satzdauer, Partnerwechsel,
// Aufwärmsätze, Blockwechsel; docs/konzepte/einheit-fortschritt.md) braucht sie 75 min. Bei 60 min kürzt der Vorschlag
// deshalb Sätze (unten), die Tabelle selbst prüft der Lauf mit 75 min.
test('Beispiel 1 (5.5): 2 Krafttage, 75 min, Schwerpunkt Rücken – Tabelle, Zeiten, Plan, Hinweise', () => {
	const r = run({ minutes: 75 });
	assert.equal(r.split, '2');
	assert.equal(r.splitLabel, 'Ganzkörper A/B');
	assert.deepEqual(r.routines.map((x) => [x.name, x.kind]), [['Ganzkörper · Oberschenkel vorne', 'kraft'], ['Ganzkörper · Gesäß & Oberschenkel hinten', 'kraft']]);
	assert.deepEqual(rows(r.routines[0]), TABLE_A);
	assert.deepEqual(rows(r.routines[1]), TABLE_B);
	assert.deepEqual(r.routines.map(secs), [4497, 4476]);
	assert.deepEqual(r.minutes, [75, 75]);
	assert.deepEqual(r.sets, [22, 21]);
	for (const x of r.routines) {
		assert.deepEqual(x.blocks.map((b) => [b.type, b.name]), [['cardio', 'Aufwärmen'], ['check', 'Schulter-Vorbereitung'], ['sets', 'Kraft'], ['cardio', 'Zone 2']]);
		assert.ok(x.blocks.every((b) => !('id' in b)), 'Block-IDs vergibt createRoutine');
		assert.deepEqual(x.blocks[1].items.map((it) => [it.exercise, it.sets, it.reps]), [['ar', 1, '15'], ['pa', 1, '15'], ['fp', 1, '15']]);
		assert.equal(zone2Minutes(x), 20);
	}
	assert.deepEqual(r.plan, [
		{ day: 1, time: '16:00', kind: 'kraft', routineIndex: 0, optional: false },
		{ day: 3, time: '08:00', kind: 'ausdauer', routineId: ausdauerR.id, optional: false },
		{ day: 5, time: '16:00', kind: 'kraft', routineIndex: 1, optional: false }
	]);
	assert.deepEqual(r.replaced, []);
	assert.deepEqual(r.warnings, []);
	assert.deepEqual(ids(r.notes), ['shoulder_indirect']);
	assert.equal(r.notes[0].text, 'Schultern werden über das Drücken mittrainiert. Direkte Übungen meidet der Plan wegen der Einschränkung.');
	// Schwerpunkt Rücken (Lat + oberer Rücken) 12, Gruppe Rücken gesamt 15,5
	assert.equal(r.volume.focus.ruecken.sets, 12);
	assert.equal(r.volume.groups.ruecken.sets, 15.5);
	assert.equal(r.volume.groups.schultern.sets, 3);

	// Plan-Check des Vorschlags: nur Infos
	assert.deepEqual(counted(r.check.items), []);
	const ask = r.check.items.filter((i) => i.id === 'ask_tag');
	assert.equal(ask.length, 1);
	assert.deepEqual([...ask[0].data.exercises].sort(), ['fp', 'lz', 'lzk']);
	assert.equal(r.check.items.find((i) => i.id === 'endurance').title, 'Ausdauer im Plan: 115 min pro Woche');
	assert.equal(r.check.items.find((i) => i.id === 'push_pull').title, 'Drücken 6 : Ziehen 12 Sätze');

	// Vergleich mit dem aktuellen Plan
	const before = planCheck({ plan: STANDARD, list: own, exercises, coach: COACH, profile: {}, phaseKey: PHASE, hidden: new Set(), now: NOW });
	const cmp = compareChecks(before.items, r.check.items);
	assert.deepEqual([cmp.before, cmp.after], [2, 0]);
	assert.deepEqual(cmp.lines.map((l) => l.text), ['Erledigt: Rumpf an 0 von 2 Tagen', 'Bleibt als Info: Ausdauer im Plan: 115 min pro Woche']);
	assert.deepEqual(cmp.infos.map((i) => i.id).sort(), ['ask_tag', 'push_pull']);

	// Begründungen: Verlauf, Variante, Hauptübung, Klären-Hinweis
	const why = (x, key) => x.reasons[setsBlock(x).items.find((it) => it.exercise === key).id].map((y) => y.text);
	assert.ok(why(r.routines[0], 'bp').includes('6 Einheiten Verlauf – kein unnötiger Wechsel'));
	assert.ok(why(r.routines[1], 'rmb').includes('Variante für Tag B: anderes Gerät, gleiches Muster'));
	assert.ok(why(r.routines[1], 'hy').includes('Hauptübung bleibt an beiden Tagen'));
	assert.ok(why(r.routines[0], 'lz').some((t) => /mit Behandlungsteam klären/.test(t)));
	assert.ok(why(r.routines[1], 'bd').includes('je Seite'));
	assert.match(setsBlock(r.routines[1]).hint, /Bird-Dog am Boden: 8 je Seite\./);
	assert.equal(r.intro.length, 3);
	assert.match(r.intro[1].text, /1–2 Wdh mehr als die obere Grenze.*2–10 %/);
});

test('Beispiel 1 mit 60 min: gekürzt wie „Wenig Zeit?“ (Aufwärmen 5, dann Sätze, Schwerpunkt zuletzt), Schwerpunkt bleibt bei 10', () => {
	const r = run();
	assert.deepEqual(r.routines.map(secs), [3810, 3831]);
	assert.deepEqual(r.minutes, [64, 64], 'höchstens Ziel + 5 min');
	assert.deepEqual(r.sets, [18, 18]);
	assert.deepEqual(rows(r.routines[0]).map((x) => [x[0], x[2]]), [['bp', 3], ['lz', 3], ['br', 2], ['ru', 2], ['hy', 2], ['plk', 2], ['tr', 2], ['bi', 2]]);
	assert.deepEqual(rows(r.routines[1]).map((x) => [x[0], x[2]]), [['gs', 3], ['rmb', 3], ['bpk', 2], ['lzk', 2], ['hy', 2], ['bd', 2], ['trm', 2], ['kc', 2]]);
	for (const x of r.routines) {
		assert.equal(x.blocks[0].items[0].seconds, 300);
		assert.equal(zone2Minutes(x), 20);
		assert.ok(setsBlock(x).items.every((it) => it.sets >= 2), 'Untergrenze 2 Sätze');
	}
	assert.equal(r.volume.focus.ruecken.sets, 10);
	assert.deepEqual(r.warnings, []);
	assert.deepEqual(counted(r.check.items), []);
});

test('Beispiel 2 (5.5): Schwerpunkt Brust – 60 min gekürzt mit Warnung, 75 min mit Schrägbankdrücken, 90 min mehr Zone 2', () => {
	const r = run({ focus: ['brust'] });
	// Brust-Supersätze (B) werden zuletzt gekürzt
	assert.deepEqual(rows(r.routines[0]).map((x) => x[2]), [2, 2, 3, 3, 2, 2, 2, 2]);
	assert.deepEqual(rows(r.routines[1]).map((x) => x[2]), [2, 2, 3, 3, 2, 2, 2, 2]);
	assert.deepEqual(r.warnings.map((w) => w.text), ['Schwerpunkt Brust: 6 von 10 Sätzen – mehr geht mit mehr Zeit oder einem weiteren Krafttag']);
	assert.deepEqual(r.warnings[0].sources, [1]);

	const long = run({ focus: ['brust'], minutes: 75 });
	for (const x of long.routines) {
		assert.deepEqual(rows(x).at(-1), ['lse', undefined, 2, '12–15', 60]);
		assert.equal(zone2Minutes(x), 20, 'Zone 2 bleibt 20 min (4737 + 600 > 4500)');
	}
	assert.deepEqual(long.routines.map(secs), [4737, 4716]);
	assert.deepEqual(rows(long.routines[0]).slice(0, -1), TABLE_A);
	assert.deepEqual(rows(long.routines[1]).slice(0, -1), TABLE_B);
	assert.equal(long.volume.focus.brust.sets, 10);
	assert.deepEqual(long.warnings, []);

	const longer = run({ focus: ['brust'], minutes: 90 });
	assert.deepEqual(longer.routines.map((x) => zone2Minutes(x)), [25, 25], 'Zone 2 +5 min, solange 10 min Luft bleiben');
	assert.deepEqual(longer.routines.map(secs), [5037, 5016]);
});

// Mit der realistischen Schätzung passen in 45 min Kraft (2 Sätze) und Zone 2 (15 min) nicht mehr zusammen (ca. 56 min):
// Zone 2 fällt mit Warnung weg (bestehende Regel), die frei werdende Zeit behält den Schwerpunkt bei 3 Sätzen.
test('Beispiel 3 (5.5): 45 min – Aufwärmen 5, Zone 2 passt nicht (Warnung), Untergrenze 2 Sätze, Schwerpunkt zuletzt gekürzt', () => {
	const r = run({ minutes: 45 });
	assert.deepEqual(r.routines.map(secs), [2610, 2631]);
	assert.deepEqual(r.minutes, [44, 44]);
	for (const x of r.routines) {
		assert.equal(x.blocks[0].items[0].seconds, 300);
		assert.equal(zone2(x), undefined);
		assert.ok(setsBlock(x).items.every((it) => it.sets >= 2));
	}
	assert.deepEqual(rows(r.routines[0]).map((x) => [x[0], x[2]]), [['bp', 2], ['lz', 3], ['br', 2], ['ru', 3], ['hy', 2], ['plk', 2], ['tr', 2], ['bi', 2]]);
	assert.deepEqual(r.warnings.map((w) => [w.id, w.text]), [['zone2_dropped', 'Zone 2 passt nicht in 45 min – Zone 2 dann an Ausdauertagen']]);
	assert.equal(r.volume.focus.ruecken.sets, 12);
	const hy = setsBlock(r.routines[1]).items.find((it) => it.exercise === 'hy');
	assert.ok(r.routines[1].reasons[hy.id].some((x) => x.text === 'gekürzt wegen 45 min, Reihenfolge wie ‚Wenig Zeit?‘ (Setzung)'));
	for (const g of ['brust', 'ruecken', 'beine', 'rumpf', 'arme']) assert.ok(r.volume.groups[g].sets >= 4, g);
});

test('Wochentage: bisherige Krafttage zuerst, Ausdauer auf freie Tage, übrige werden Ruhetag', () => {
	const sat = { day: 6, time: '10:00', kind: 'ausdauer', routine: ausdauerR.id, optional: true };
	const plan = [{ ...STANDARD[0] }, { day: 3, time: '16:00', kind: 'kraft', routine: kraftR.id, optional: false }, { ...STANDARD[2] }, sat];
	const r = run({}, { current: { plan, list: own } });
	assert.deepEqual(r.plan.map((e) => [e.day, e.kind, e.time]), [[1, 'kraft', '16:00'], [5, 'kraft', '16:00'], [6, 'ausdauer', '10:00']]);
	assert.deepEqual(r.replaced.map((x) => [x.day, x.routine?.id]), [[3, kraftR.id]]);

	const three = run({ days: { kraft: 3, ausdauer: 1 } });
	assert.deepEqual(three.plan.map((e) => [e.day, e.kind, e.routineIndex ?? e.routineId]), [[1, 'kraft', 0], [3, 'kraft', 1], [5, 'kraft', 0], [6, 'ausdauer', ausdauerR.id]]);
	assert.equal(three.split, '3');
	assert.deepEqual(three.replaced, []);

	const none = suggestPlan({ coach: { v: 1, days: { kraft: 2, ausdauer: 1 }, minutes: 60 }, exercises, now: NOW });
	assert.deepEqual(none.plan.map((e) => [e.day, e.time, e.kind]), [[1, '16:00', 'kraft'], [3, '08:00', 'ausdauer'], [5, '16:00', 'kraft']]);
	assert.deepEqual(none.routines.map((x) => x.name), ['Ganzkörper · Oberschenkel vorne', 'Ganzkörper · Gesäß & Oberschenkel hinten', 'Ausdauer']);
	assert.equal(none.plan[1].routineIndex, 2, 'ohne Ausdauer-Routine eine neue');
	const aus = none.routines[2];
	assert.deepEqual(aus.blocks.map((b) => [b.type, b.optional]), [['cardio', true], ['cardio', false]]);
	assert.equal(zone2Minutes(aus), 45);

	const many = run({ days: { kraft: 6, ausdauer: 3 } });
	assert.ok(many.warnings.some((w) => w.id === 'days_over'));
	assert.equal(many.plan.length, 7);
});

test('Ziele je Platz: Rumpf nach der Übung (pp „10–12“ je Seite, plk nie „8“), Beine-Tag C mit Ziel', () => {
	const r = run({ missing: ['bd'] });
	assert.deepEqual(rows(r.routines[1])[5], ['pp', 'C', 2, '10–12', 60]);
	assert.match(setsBlock(r.routines[1]).hint, /Pallof Press[^:]*: 10–12 je Seite/);
	for (const x of [r, run(), run({ days: { kraft: 5 } }), run({ days: { kraft: 4 } })])
		for (const rt of x.routines) for (const it of setsBlock(rt)?.items || []) if (it.exercise === 'plk') assert.equal(it.reps, '30–45');
	assert.deepEqual(defaultTarget(byKey.plk, { slot: 'rumpf' }), { reps: '30–45', perSide: false });
	assert.deepEqual(defaultTarget(byKey.bd, { slot: 'rumpf' }), { reps: '8', perSide: true });
	assert.deepEqual(defaultTarget(byKey.pp, { slot: 'rumpf' }), { reps: '10–12', perSide: true });
	assert.deepEqual(defaultTarget(byKey.bp, { slot: 'knie', reps: '8–12' }), { reps: '8–12', perSide: false });
	assert.deepEqual(defaultTarget(byKey.plk, { slot: 'knie', reps: '8–12' }), { reps: '30–45', perSide: false });
	const legs = run({ days: { kraft: 6, ausdauer: 0 } }).routines.find((x) => x.name === 'Beine');
	const c = setsBlock(legs).items.at(-1);
	assert.ok(c.reps, 'Beine C hat ein Ziel');
	assert.equal(c.exercise, 'pp');
	assert.equal(c.reps, '10–12');
});

test('Schulter: ohne Einschränkung eigene Notiz, keine Vorbereitung ohne check-Block, keine Klären-Gründe', () => {
	const noPrep = own.map((t) => (t.kind === 'kraft' ? { ...t, blocks: t.blocks.filter((b) => b.type !== 'check') } : t));
	const r = suggestPlan({ coach: { v: 1, days: { kraft: 2, ausdauer: 1 }, minutes: 60 }, exercises, entries: ENTRIES, current: { plan: STANDARD, list: noPrep }, now: NOW, phaseKey: PHASE });
	assert.equal(r.notes.find((n) => n.id === 'shoulder_indirect').text, 'Schultern werden über das Drücken mittrainiert. Eine eigene Schulterübung sieht der Vorschlag nicht vor.');
	for (const x of r.routines) {
		assert.ok(!x.blocks.some((b) => b.type === 'check'), 'keine Vorbereitung');
		assert.ok(!Object.values(x.reasons).flat().some((y) => /Behandlungsteam/.test(y.text)));
	}
	// gespeicherte Schulter-Einschränkung ohne check-Block: Standard-Vorbereitung
	const withR = suggestPlan({ coach: { ...COACH }, exercises, entries: ENTRIES, current: { plan: STANDARD, list: noPrep }, now: NOW, phaseKey: PHASE });
	assert.deepEqual(withR.routines[0].blocks[1].items.map((it) => it.exercise), ['ar', 'pa', 'fp']);
});

test('Aufteilungen: 1 Tag mit Warnung, 3 = A/B/A, 4 = Ober/Unter × 2, 5/6 = Drücken/Ziehen/Beine, Ober/Unter bei 2 mit Warnung', () => {
	const one = run({ days: { kraft: 1, ausdauer: 1 } });
	assert.deepEqual(one.routines.map((x) => x.name), ['Ganzkörper']);
	assert.deepEqual(rows(one.routines[0]).map((x) => x[0]), TABLE_A.map((x) => x[0]));
	assert.ok(one.warnings.some((w) => w.id === 'one_day'));

	const three = run({ days: { kraft: 3, ausdauer: 0 } });
	assert.deepEqual(three.routines.map((x) => x.name), ['Ganzkörper · Oberschenkel vorne', 'Ganzkörper · Gesäß & Oberschenkel hinten']);
	assert.deepEqual(three.plan.map((e) => e.routineIndex), [0, 1, 0]);

	const four = run({ days: { kraft: 4, ausdauer: 0 } });
	assert.deepEqual(four.routines.map((x) => x.name), ['Oberkörper A', 'Unterkörper A', 'Oberkörper B', 'Unterkörper B']);
	assert.equal(four.plan.length, 4);
	for (const g of ['brust', 'ruecken', 'beine', 'rumpf', 'arme']) assert.ok(four.volume.groups[g].days >= 2, `${g} an 2 Tagen`);

	const five = run({ days: { kraft: 5, ausdauer: 0 } });
	assert.deepEqual(five.routines.map((x) => x.name), ['Drücken', 'Ziehen', 'Beine', 'Oberkörper A', 'Unterkörper A']);
	const six = run({ days: { kraft: 6, ausdauer: 0 } });
	assert.deepEqual(six.routines.map((x) => x.name), ['Drücken', 'Ziehen', 'Beine']);
	assert.deepEqual(six.plan.map((e) => e.routineIndex), [0, 1, 2, 0, 1, 2]);

	const ou = run({ prefs: { ...COACH.prefs, split: 'ober_unter' } });
	assert.deepEqual(ou.routines.map((x) => x.name), ['Oberkörper A', 'Unterkörper A']);
	assert.equal(ou.warnings.find((w) => w.id === 'split_once').text, 'Jede Gruppe nur 1× pro Woche – unter der ACSM-Empfehlung, für genau dieses Schema gibt es keine direkte Studie');
	assert.ok(run({ days: { kraft: 3 }, prefs: { ...COACH.prefs, split: 'ober_unter' } }).notes.some((n) => n.id === 'split_ignored'));
});

test('Einschränkung „Überkopf meiden“: Zug senkrecht entfällt mit Warnung, Bein/Zug/Drücken bleibt erfüllt', () => {
	const r = run({ restrictions: [{ ...LEGACY_SHOULDER, avoid: [...LEGACY_SHOULDER.avoid, 'overhead'], ask: ['abd_er'] }] });
	for (const x of r.routines) assert.ok(!keys(x).some((k) => ['lz', 'lzk', 'kz'].includes(k)));
	assert.ok(r.warnings.some((w) => w.id === 'no_slot:zug_v' && /Zug senkrecht/.test(w.text)));
	assert.ok(!r.check.items.some((i) => i.id === 'leg_pull_push'));
	assert.ok(keys(r.routines[0]).includes('ru'));
});

test('Katalog und Vorlieben: fehlendes Gerät, Lieblingsübung, ohne Supersätze', () => {
	assert.equal(keys(run({ missing: ['bp'] }).routines[0])[0], 'gs');
	const liked = run({ prefs: { ...COACH.prefs, likes: ['kc'] } });
	assert.equal(keys(liked.routines[0]).at(-1), 'kc');
	const lid = setsBlock(liked.routines[0]).items.at(-1).id;
	assert.ok(liked.routines[0].reasons[lid].some((x) => x.text === 'Lieblingsübung'));
	assert.ok(!keys(run({ prefs: { ...COACH.prefs, dislikes: ['bp'] } }).routines[0]).includes('bp'));

	const solo = run({ prefs: { ...COACH.prefs, supersets: false } });
	for (const x of solo.routines) {
		assert.ok(setsBlock(x).items.every((it) => !it.group), 'keine Gruppen');
		assert.deepEqual(setsBlock(x).items.slice(0, 2).map((it) => it.rest), [90, 90], 'Pause der Gruppe je Item');
	}
});

test('Supersatz-Paare nie mit gleichem Hauptmuskel, kein Item mit gemiedenem Tag – alle Aufteilungen und Varianten', () => {
	const coaches = [{}, { restrictions: [] }, { missing: ['bp', 'lz', 'ru', 'br'] }, { missing: ['bd', 'plk'] }, { restrictions: [{ ...LEGACY_SHOULDER, avoid: ['overhead', 'dips'] }] }];
	for (const c of coaches)
		for (const days of [1, 2, 3, 4, 5, 6])
			for (const split of ['ganzkoerper', 'ober_unter']) {
				const r = run({ ...c, days: { kraft: days, ausdauer: 0 }, prefs: { ...COACH.prefs, split } });
				const avoid = new Set((c.restrictions || COACH.restrictions).flatMap((x) => x.avoid));
				for (const x of r.routines) {
					const items = x.blocks.filter((b) => b.type === 'sets' || b.type === 'check').flatMap((b) => b.items);
					for (const it of items) assert.ok(!stressOf(byKey[it.exercise]).some((t) => avoid.has(t)), `${it.exercise} gemieden`);
					const groups = {};
					for (const it of setsBlock(x)?.items || []) if (it.group) (groups[it.group] ||= []).push(primaryOf(byKey[it.exercise]));
					for (const [g, m] of Object.entries(groups)) {
						assert.equal(new Set(m).size, m.length, `${x.name} ${g}: ${m}`);
						assert.ok(m.length >= 2, 'Supersatz mit mindestens 2');
					}
				}
			}
	assert.ok(Object.keys(DAY_TEMPLATES).length === 9 && Object.keys(SPLITS).length === 7 && SLOT_ORDER.knie[0] === 'bp');
});

test('Determinismus, Alter ab 65, Rahmen aus Profil bzw. aktueller Routine', () => {
	assert.deepEqual(strip(run()), strip(run()));
	assert.ok(run({}, { profile: { birth_year: 1955 } }).warnings.some((w) => w.id === 'age65'));
	assert.deepEqual(frameOf({ coach: COACH }), { kraft: 2, ausdauer: 1, minutes: 60, split: 'ganzkoerper' });
	const f = frameOf({ coach: {}, exercises, current: { plan: STANDARD, list: own }, phaseKey: PHASE });
	assert.deepEqual(f, { kraft: 2, ausdauer: 1, minutes: 75, split: 'ganzkoerper' }, 'Schätzung der aktuellen Kraft-Routine (ca. 75 min) → 75');
});

test('starterAB = Tabelle 5.5 ohne Verlauf, auch mit leerem Profil; fehlendes Gerät aus dem Profil', () => {
	for (const c of [COACH, {}]) {
		const ab = starterAB(exercises, templates, c, { phaseKey: PHASE });
		assert.deepEqual(ab.map((x) => x.name), ['Ganzkörper · Oberschenkel vorne', 'Ganzkörper · Gesäß & Oberschenkel hinten']);
		assert.deepEqual(rows(ab[0]), TABLE_A);
		assert.deepEqual(rows(ab[1]), TABLE_B);
	}
	assert.equal(keys(starterAB(exercises, templates, { missing: ['bp'] })[0])[0], 'gs');
	// Rückfall ohne entschiedene Einschränkungen: nur die alte Meiden-Regel, keine Klären-Gründe
	const fallback = starterAB(exercises, templates, {});
	assert.ok(!fallback.flatMap((x) => Object.values(x.reasons).flat()).some((y) => /Behandlungsteam/.test(y.text)));
});

test('slots: je Übung der Platz aus der Tages-Vorlage (für „Plan aktualisieren“), nicht in den Blöcken', () => {
	const ab = starterAB(exercises, templates, COACH, { phaseKey: PHASE });
	const slotsOf = (r) => setsBlock(r).items.map((it) => r.slots[it.id]);
	assert.deepEqual(slotsOf(ab[0]), ['knie', 'zug_v', 'druck_h', 'zug_h', 'huefte', 'rumpf', 'arm:trizeps', 'arm:bizeps']);
	assert.deepEqual(slotsOf(ab[1]), ['knie', 'zug_h', 'druck_h', 'zug_v', 'huefte', 'rumpf', 'arm:trizeps', 'arm:bizeps']);
	assert.ok(ab.every((r) => r.blocks.every((b) => (b.items || []).every((it) => !('slot' in it)))));
});

test('Meiden-Rückfall ohne Entscheidung nur für Bestandskonten: Lieblingsübung „Dips“ nur bei neuen Konten im Vorschlag', () => {
	const dips = { id: 'id_x', key: 'x_dips', name: 'Dips am Barren', kind: 'kraft', user: 'u1', muscles: ['trizeps', 'brust'], primary: 'trizeps', pattern: 'arm', tracking: 'bodyweight' };
	const has = (legacy, coach = {}) => suggestPlan({ coach: { days: { kraft: 2, ausdauer: 0 }, minutes: 60, prefs: { likes: ['x_dips'] }, ...coach }, exercises: [...exercises, dips], now: NOW, legacy })
		.routines.some((r) => keys(r).includes('x_dips'));
	assert.equal(has(true), false, 'Bestandskonto: Rückfall meidet Dips');
	assert.equal(has(false), true, 'neues Konto: keine Meiden-Regel ohne Entscheidung');
	assert.equal(has(false, { restrictions: [LEGACY_SHOULDER] }), false, 'eigene Einschränkung wirkt immer');
	const ab = (legacy) => starterAB([...exercises, dips], templates, {}, { phaseKey: PHASE, legacy });
	assert.deepEqual(rows(ab(false)[0]), TABLE_A, 'starterAB ohne Profil: gleiche Tabelle');
	assert.deepEqual(rows(ab(true)[0]), TABLE_A);
});

test('Jede Quelle der Begründungen, Warnungen und Hinweise ist belegt oder als Grundlage benannt', () => {
	const BASIS = ['G', 'F', 'regel', 'eigen', 'none'];
	const variants = [run(), run({ focus: ['brust'] }), run({ minutes: 30 }), run({ days: { kraft: 1 } }), run({ prefs: { ...COACH.prefs, split: 'ober_unter', likes: ['kc'] } }),
		run({ restrictions: [{ ...LEGACY_SHOULDER, avoid: ['overhead'] }] }), run({}, { profile: { birth_year: 1950 } }), run({ days: { kraft: 6, ausdauer: 3 } })];
	for (const r of variants) {
		const all = [...r.warnings, ...r.notes, ...r.intro, ...r.routines.flatMap((x) => Object.values(x.reasons).flat())];
		assert.ok(all.length > 0);
		for (const x of all) {
			assert.ok(Array.isArray(x.sources) && x.sources.length, x.text);
			for (const s of x.sources) assert.ok(typeof s === 'number' ? sourceOf(s) : BASIS.includes(s), `${x.text}: ${s}`);
		}
	}
	assert.ok(STRESS_TAGS.length > 0);
});

// Katalog 3: Ausrüstung im Vorschlag
const HOME = { equipment: 'zuhause', days: { kraft: 2, ausdauer: 0 }, minutes: 45, restrictions: [], focus: [] };
const home = (coach = {}, extra = {}) => suggestPlan({ coach: { ...COACH, ...HOME, ...coach }, profile: {}, exercises, entries: [], now: NOW, legacy: false, ...extra });
const allItems = (r) => r.routines.flatMap((x) => x.blocks.flatMap((b) => b.items.map((it) => it.exercise)));
const OLD_SLOT_ORDER = {
	knie: ['bp', 'gs', 'ssk'], huefte: ['hy', 'gb'], druck_h: ['br', 'bpk', 'lse'], zug_h: ['ru', 'rmb', 'kr'], zug_v: ['lz', 'lzk', 'kz'],
	rumpf: ['plk', 'bd', 'pp', 'db', 'rsm'], 'arm:trizeps': ['tr', 'trm', 'tpe'], 'arm:bizeps': ['bi', 'kc', 'bim'],
	'bein_iso:beinbeuger': ['bbm'], 'bein_iso:waden': ['wh'], 'bein_iso:quadrizeps': ['bst'], schulterpflege: ['ar', 'pa', 'fp', 'rf']
};

test('Katalog 3 – Zuhause ohne Gerät: Eigengewicht-Plan, Warnungen mit Ursache und Ausweg, Zone 2 draußen, Ausdauertag', () => {
	const r = home();
	assert.deepEqual(r.routines.map(keys), [
		['eg_kniebeuge', 'lse', 'eg_tischrudern', 'gb', 'plk', 'eg_trizeps'],
		['eg_ausfall_r', 'eg_tischrudern', 'eg_liegestuetz', 'gb', 'bd', 'eg_trizeps']
	]);
	assert.ok(allItems(r).every((k) => !byKey[k] || !byKey[k].gear || byKey[k].gear.length === 0), 'nur ohne Gerät');
	assert.deepEqual(r.warnings.map((w) => w.id), ['no_slot:zug_v', 'no_slot:arm:bizeps']);
	// Ursache und Ausweg in derselben Warnung, ohne Klammern in Klammern
	assert.equal(r.warnings[0].text, 'Keine Übung für Zug senkrecht mit deinen Geräten – möglich mit Widerstandsband oder Klimmzugstange, z. B. Latzug (Band) oder Negative Klimmzüge');
	assert.match(r.warnings[1].text, /^Keine Übung für Arm, Bizeps mit deinen Geräten – möglich mit /);
	assert.ok(!r.notes.some((n) => n.id.startsWith('gear_hint')), 'kein getrennter Absatz mehr');
	for (const x of r.routines) {
		const cardio = x.blocks.filter((b) => b.type === 'cardio');
		assert.deepEqual(cardio.map((b) => [b.name, b.cardio.activity]), [['Aufwärmen', 'gehen'], ['Zone 2 · draußen', 'gehen']]);
		assert.deepEqual(cardio.map((b) => b.items[0].exercise), ['warm', 'z2'], 'Items bleiben warm/z2 (alte Clients)');
		assert.ok(!x.blocks.some((b) => b.type === 'check'), 'keine Vorbereitung ohne Band');
	}
	const why = (x, key) => x.reasons[setsBlock(x).items.find((it) => it.exercise === key).id].map((y) => y.text);
	assert.ok(why(r.routines[0], 'eg_kniebeuge').includes('passend zu deinen Geräten'));
	// Ausdauertag zuhause: neue Routine draußen
	const a = home({ days: { kraft: 2, ausdauer: 1 } }, { current: { plan: [], list: [] } });
	const aus = a.routines.find((x) => x.kind === 'ausdauer');
	assert.deepEqual(aus.blocks.map((b) => [b.name, b.cardio.activity]), [['Aufwärmen', 'gehen'], ['Zone 2 · draußen', 'gehen']]);
	// Vorhandene Ausdauer-Routine mit Geräten im Studio passt zuhause ohne Cardiogerät nicht, eine draußen schon
	const z2 = (activity) => ({ id: 'cardio', type: 'cardio', name: 'Zone 2', optional: false, minutes: 45, cardio: { role: 'main', zone2: true, activity, watts: 0, speed_kmh: 0, incline_pct: 0 }, items: [{ id: 'i1', exercise: 'z2', seconds: 2700 }] });
	const studioAus = { id: 'aus1', name: 'Mittwoch · Ausdauer', kind: 'ausdauer', format: 2, blocks: [z2('')] };
	const b = home({ days: { kraft: 2, ausdauer: 1 } }, { current: { plan: [], list: [studioAus] } });
	assert.ok(b.routines.some((x) => x.kind === 'ausdauer' && x.blocks.at(-1).name === 'Zone 2 · draußen'), 'neue Routine draußen');
	assert.ok(b.plan.some((e) => e.kind === 'ausdauer' && e.routineIndex != null && !e.routineId));
	const outAus = { ...studioAus, id: 'aus2', blocks: [z2('gehen')] };
	const c = home({ days: { kraft: 2, ausdauer: 1 } }, { current: { plan: [], list: [outAus] } });
	assert.ok(!c.routines.some((x) => x.kind === 'ausdauer'), 'vorhandene Routine draußen wird übernommen');
	assert.ok(c.plan.some((e) => e.routineId === 'aus2'));
	const studio = suggestPlan({ coach: { ...COACH, days: { kraft: 2, ausdauer: 1 } }, profile: {}, exercises, entries: [], now: NOW, legacy: false, current: { plan: [], list: [studioAus] } });
	assert.ok(studio.plan.some((e) => e.routineId === 'aus1'), 'Studio: vorhandene Routine wie bisher');
	// 4 Tage: Unterkörper mit Nordic Curls und einbeinigem Wadenheben
	const four = home({ days: { kraft: 4, ausdauer: 0 } });
	assert.ok(keys(four.routines[1]).includes('eg_nordic') && keys(four.routines[1]).includes('eg_waden1'));
	assert.ok(four.warnings.some((w) => w.id === 'no_slot:schulterpflege'));
});

test('Katalog 3 – Zuhause mit Ausrüstung: Kurzhanteln, Kettlebell, Band, Kurzhanteln + Band + Stange', () => {
	assert.deepEqual(home({ gear: ['kurzhantel'] }).routines.map(keys), [
		['gs', 'lse', 'kr', 'gb', 'plk', 'kh_kickback', 'kc'],
		['ssk', 'eg_tischrudern', 'kh_boden', 'gb', 'bd', 'kh_trizeps_ok', 'kh_hammer']
	]);
	assert.deepEqual(home({ gear: ['kettlebell'] }).routines.map(keys), [
		['gs', 'lse', 'kr', 'gb', 'plk', 'eg_trizeps'],
		['eg_kniebeuge', 'eg_tischrudern', 'eg_liegestuetz', 'gb', 'bd', 'eg_trizeps']
	]);
	const band = home({ gear: ['band'] });
	assert.deepEqual(band.warnings, []);
	for (const k of ['ba_latzug', 'ba_rudern', 'ba_trizeps', 'ba_curl']) assert.ok(band.routines.some((x) => keys(x).includes(k)), k);
	const full = home({ gear: ['kurzhantel', 'band', 'stange'] });
	assert.deepEqual(full.routines.map(keys), [
		['gs', 'ba_latzug', 'lse', 'kr', 'gb', 'plk', 'ba_trizeps', 'kc'],
		['ssk', 'ba_rudern', 'kh_boden', 'eg_klimm_neg', 'gb', 'bd', 'kh_kickback', 'kh_hammer']
	]);
	assert.ok(!full.warnings.some((w) => w.id.startsWith('no_slot')));
	assert.equal(defaultTarget(byKey.eg_klimm_neg, { slot: 'zug_v', reps: '10–12' }).reps, '3–5');
	assert.equal(setsBlock(full.routines[1]).items.find((it) => it.exercise === 'eg_klimm_neg').reps, '3–5');
});

test('Katalog 3 – Ausrüstung schlägt Vorliebe; kleines Studio ohne Antwort = Studio, mit Antwort ohne Maschinen', () => {
	const like = { prefs: { ...COACH.prefs, likes: ['lh_bank'] } };
	assert.ok(!allItems(home({ ...like, gear: ['kurzhantel', 'bank'] })).includes('lh_bank'));
	const studio = suggestPlan({ coach: { days: { kraft: 2, ausdauer: 0 }, minutes: 60, ...like }, exercises, now: NOW, legacy: false });
	const drueck = setsBlock(studio.routines[0]).items.find((it) => it.exercise === 'lh_bank');
	assert.ok(drueck, 'Studio, neues Konto: Lieblingsübung am Platz Drücken waagrecht');
	assert.deepEqual(strip(run({ equipment: 'studio_klein' })), strip(run()), 'kleines Studio ohne Antwort = Studio');
	assert.deepEqual(strip(run({ equipment: 'studio', gear: ['band'] })), strip(run()), 'Studio: gespeicherte Antwort wirkt nicht');
	const small = run({ equipment: 'studio_klein', gear: ['kurzhantel', 'bank', 'kabel'] });
	assert.ok(!allItems(small).some((k) => byKey[k]?.gear?.includes('maschine')), 'keine Maschine');
	assert.ok(allItems(small).length > 10);
});

test('Katalog 3 – Vorbereitung zuhause: Band statt Kabelzug, ohne Band keine Vorbereitung mit Hinweis', () => {
	const withBand = run({ equipment: 'zuhause', gear: ['band'] });
	for (const x of withBand.routines.filter((r) => r.kind === 'kraft')) {
		const check = x.blocks.find((b) => b.type === 'check');
		assert.deepEqual(check.items.map((it) => it.exercise), ['ba_ar', 'ba_pa', 'ba_fp']);
		assert.equal(check.hint, 'Leichtes Widerstandsband statt Kabelzug.');
		assert.ok(check.items.every((it) => x.reasons[it.id]?.some((y) => y.text === 'Vorbereitung mit Band statt Kabelzug – passend zu deinen Geräten')));
	}
	const without = run({ equipment: 'zuhause' });
	for (const x of without.routines) assert.ok(!x.blocks.some((b) => b.type === 'check'));
	assert.equal(without.notes.find((n) => n.id === 'prep_gear').text, 'Schulter-Vorbereitung braucht ein Widerstandsband – ohne entfällt sie im Vorschlag.');
	assert.equal(without.notes.filter((n) => n.id === 'prep_gear').length, 1, 'Notiz nur einmal');
	// Studio: Vorbereitung bleibt am Kabelzug
	assert.deepEqual(run().routines[0].blocks[1].items.map((it) => it.exercise), ['ar', 'pa', 'fp']);
});

test('Katalog 3 – nie eine Übung unter „Meiden“, auch zuhause und mit allen neuen als Lieblingsübung', () => {
	const fresh = exercises.filter((e) => /^(lh|sz|kh|kb|ma|eg|kt|ba)_/.test(e.key)).map((e) => e.key);
	assert.equal(fresh.length, 94);
	const avoid = new Set(LEGACY_SHOULDER.avoid);
	const gears = [{}, { equipment: 'zuhause' }, { equipment: 'zuhause', gear: ['kurzhantel', 'band', 'stange', 'barren', 'kettlebell'] }];
	for (const g of gears)
		for (const [legacy, restrictions] of [[true, undefined], [false, [LEGACY_SHOULDER]]])
			for (const days of [1, 2, 3, 4, 5, 6])
				for (const split of ['ganzkoerper', 'ober_unter']) {
					const coach = { ...COACH, ...g, days: { kraft: days, ausdauer: 0 }, prefs: { ...COACH.prefs, split, likes: fresh } };
					if (restrictions) coach.restrictions = restrictions;
					else delete coach.restrictions;
					const r = suggestPlan({ coach, exercises, entries: [], now: NOW, legacy });
					for (const k of allItems(r)) assert.ok(!stressOf(byKey[k] || {}).some((t) => avoid.has(t)), `${k} (${days}, ${split}, ${g.equipment || 'studio'})`);
				}
});

test('Katalog 3 – SLOT_ORDER: bisherige Reihenfolge vorne, neue Keys je höchstens einmal und passend', () => {
	for (const [slot, old] of Object.entries(OLD_SLOT_ORDER)) assert.deepEqual(SLOT_ORDER[slot].slice(0, old.length), old, slot);
	const seen = new Map();
	for (const [slot, list] of Object.entries(SLOT_ORDER)) {
		for (const k of list.slice(OLD_SLOT_ORDER[slot].length)) {
			assert.ok(!seen.has(k), `${k} doppelt`);
			seen.set(k, slot);
			const e = byKey[k];
			assert.ok(e, k);
			const [pattern, muscle] = slot.split(':');
			assert.equal(e.pattern, pattern, `${k}: Muster`);
			if (muscle) assert.equal(primaryOf(e), muscle, `${k}: Hauptmuskel`);
		}
	}
	assert.equal(seen.size, 72);
});

test('Katalog 3 – Ziele je Übung, Ober/Unter Tag B, Ganzkörper A/B zuhause', () => {
	const t = (key, s = { slot: 'rumpf' }) => defaultTarget(byKey[key], s);
	assert.deepEqual(t('eg_radcrunch'), { reps: '8', perSide: true });
	assert.deepEqual(t('ba_pallof'), { reps: '10–12', perSide: true });
	assert.deepEqual(t('eg_seitstuetz'), { reps: '30–45', perSide: true });
	assert.deepEqual(t('kt_getup'), { reps: '3', perSide: true });
	assert.deepEqual(t('eg_klimmzug', { slot: 'zug_v', reps: '10–12' }), { reps: '5–8', perSide: false });
	assert.deepEqual(t('bd'), { reps: '8', perSide: true });
	assert.deepEqual(t('eg_hollow'), { reps: '30–45', perSide: false });
	assert.deepEqual(t('eg_crunch'), { reps: '8–12', perSide: false });
	const four = run({ days: { kraft: 4, ausdauer: 0 } });
	assert.ok(keys(four.routines[3]).includes('ma_beinb_l') && keys(four.routines[3]).includes('ma_waden_si'), 'Unterkörper B nimmt die zweite Variante');
	assert.ok(keys(four.routines[1]).includes('bbm') && keys(four.routines[1]).includes('wh'));
	const ab = starterAB(exercises, templates, { equipment: 'zuhause', gear: [] }, { phaseKey: PHASE, legacy: false });
	assert.deepEqual(ab.map((x) => x.name), ['Ganzkörper · Oberschenkel vorne', 'Ganzkörper · Gesäß & Oberschenkel hinten']);
	for (const x of ab) {
		for (const it of setsBlock(x).items) assert.deepEqual(byKey[it.exercise].gear, [], it.exercise);
		assert.equal(zone2(x).name, 'Zone 2 · draußen');
	}
	assert.deepEqual(rows(starterAB(exercises, templates, {}, { phaseKey: PHASE })[1]), TABLE_B, 'Studio unverändert');
});

test('Katalog 3 – Studio-Vorschläge bleiben gleich (1–3, 5, 6 Tage, Ober/Unter mit 2, Bestandskonto-Rückfall)', () => {
	const old = exercises.filter((e) => !/^(lh|sz|kh|kb|ma|eg|kt|ba)_/.test(e.key));
	assert.equal(old.length, 38);
	const cases = [...[1, 2, 3, 5, 6].map((d) => ({ days: { kraft: d, ausdauer: 1 } })), { prefs: { ...COACH.prefs, split: 'ober_unter' } }, { restrictions: undefined }];
	for (const c of cases) {
		const coach = { ...COACH, ...c };
		if ('restrictions' in c) delete coach.restrictions;
		const a = suggestPlan({ coach, profile: {}, exercises, entries: ENTRIES, current: { plan: STANDARD, list: own }, now: NOW, phaseKey: PHASE, legacy: true });
		const b = suggestPlan({ coach, profile: {}, exercises: old, entries: ENTRIES, current: { plan: STANDARD, list: own }, now: NOW, phaseKey: PHASE, legacy: true });
		assert.deepEqual(a.routines.map(rows), b.routines.map(rows), JSON.stringify(c));
		assert.deepEqual(a.warnings.map((w) => w.id), b.warnings.map((w) => w.id));
	}
});

// ---------- E6: „Was fällt schwer?“ und BMI-Automatik (ease.js) ----------

const BMI30 = { height_cm: 170, weight_kg: 86.7 }; // BMI 30,0
const BMI299 = { height_cm: 170, weight_kg: 86.4 }; // BMI 29,9
const floorOf = (r) => keys(r).filter((k) => isFloor(byKey[k]));

test('E6: ohne Vorliebe und unter BMI 30 byte-gleich; Opt-out gilt auch ab BMI 30; Taille unter der Hälfte der Größe → nichts', () => {
	const base = strip(run());
	assert.equal(base.ease, null);
	for (const extra of [{ profile: BMI299 }, { profile: { ...BMI30, weight_kg: 120 }, body: [{ date: '2026-12-01', waist: 83 }] }]) assert.deepEqual(strip(run({}, extra)), base, JSON.stringify(extra));
	assert.deepEqual(strip(run({ prefs: { ...COACH.prefs, floor: false, impact: false } }, { profile: { ...BMI30, weight_kg: 120 } })), base, '„Nicht nötig“');
	assert.notEqual(run({}, { profile: BMI30 }).ease, null, 'BMI 30,0 sortiert um');
});

test('E6: „Am Boden“ sortiert nur um – keine Übung fällt weg, Sätze bleiben, Grund an der getauschten Übung', () => {
	const base = run({ minutes: 75 });
	const own = run({ minutes: 75, prefs: { ...COACH.prefs, floor: true } });
	for (const [a, b] of base.routines.map((r, i) => [r, own.routines[i]])) {
		assert.equal(keys(a).length, keys(b).length, a.name);
		assert.deepEqual(setsBlock(a).items.map((it) => it.sets), setsBlock(b).items.map((it) => it.sets));
	}
	assert.deepEqual(floorOf(base.routines[0]), ['plk']);
	assert.deepEqual(floorOf(own.routines[0]), []);
	assert.deepEqual(keys(own.routines[0]), ['bp', 'lz', 'br', 'ru', 'hy', 'pp', 'tr', 'bi']);
	const reasons = Object.values(own.routines[0].reasons).flat().filter((x) => /Boden/.test(x.text));
	assert.deepEqual(reasons.map((x) => [x.text, x.sources]), [['Ohne Boden zuerst – du hast „Am Boden“ als schwer markiert', ['eigen']]]);
	assert.deepEqual(own.ease && [own.ease.line, own.ease.auto, own.ease.open], ['Übungen ohne Boden zuerst (deine Angabe)', false, ['impact']]);
	assert.deepEqual(own.check.items.map((i) => i.id), run({ minutes: 75, prefs: { ...COACH.prefs, floor: true } }).check.items.map((i) => i.id));
});

test('E6: einzige Bodenübung bleibt (zuhause ohne Gerät) mit Hinweis; Lieblingsübung bleibt vorn', () => {
	const home = (prefs) => suggestPlan({ coach: { v: 1, equipment: 'zuhause', gear: [], days: { kraft: 2, ausdauer: 1 }, minutes: 60, prefs }, exercises, now: NOW, legacy: false });
	const a = home({});
	const b = home({ floor: true, impact: true });
	for (const [x, y] of a.routines.map((r, i) => [r, b.routines[i]])) assert.equal(keys(x).length, keys(y).length, x.name);
	assert.ok(floorOf(b.routines[0]).length > 0, 'Bodenübungen bleiben, wo es nichts anderes gibt');
	assert.ok(Object.values(b.routines[0].reasons).flat().some((x) => /keine passende Übung ohne Boden/.test(x.text)));
	// draußen bleibt „gehen“, auch mit „Stoßbelastung“
	assert.ok(b.routines.flatMap((r) => r.blocks).filter((bl) => bl.type === 'cardio').every((bl) => bl.cardio.activity === 'gehen'));
	const liked = run({ minutes: 75, prefs: { ...COACH.prefs, floor: true, likes: ['plk'] } });
	assert.ok(keys(liked.routines[0]).includes('plk'), 'Lieblingsübung vor „Was fällt schwer?“');
});

test('E6: Automatik ersetzt keine Übung mit Verlauf, die eigene Angabe schon', () => {
	const hist = ENTRIES.map((e) => ({ ...e, sets: [...e.sets, { key: 'plk', kg: 0, reps: 0, seconds: 40, type: '' }] }));
	const auto = run({ minutes: 75 }, { profile: BMI30, entries: hist });
	assert.ok(keys(auto.routines[0]).includes('plk'));
	const own = run({ minutes: 75, prefs: { ...COACH.prefs, floor: true } }, { entries: hist });
	assert.ok(!keys(own.routines[0]).includes('plk'));
	const fresh = run({ minutes: 75 }, { profile: BMI30 });
	assert.ok(!keys(fresh.routines[0]).includes('plk'));
	assert.deepEqual([fresh.ease.line, fresh.ease.auto, fresh.ease.open], ['Übungen ohne Boden zuerst · Rad statt Laufband laufen, weil BMI\u00a0≥\u00a030', true, ['floor', 'impact']]);
	assert.deepEqual(Object.values(fresh.routines[0].reasons).flat().filter((x) => /Boden/.test(x.text)).map((x) => x.sources), [[61, 'G']]);
});

test('E6: Tag B – verschiebt die Umsortierung nur die Variante, bleibt die Bodenübung mit „keine weitere“ statt Grund', () => {
	// Im Rumpf-Platz passt nur eine Übung ohne Boden (pp): A nimmt sie, B (Variante 2) rückt dadurch auf plk
	const missing = ['rsm', 'ba_pallof', 'kh_farmer', 'ma_bauch', 'kb_crunch', 'eg_beinheben'];
	const plain = run({ minutes: 90, missing });
	const auto = run({ minutes: 90, missing }, { profile: { height_cm: 170, weight_kg: 100 } });
	const rumpf = (r) => keys(r).filter((k) => ['pp', 'plk', 'bd'].includes(k));
	assert.deepEqual(plain.routines.slice(0, 2).map(rumpf), [['plk'], ['bd']]);
	assert.deepEqual(auto.routines.slice(0, 2).map(rumpf), [['pp'], ['plk']]);
	const why = (r, key) => r.reasons[setsBlock(r).items.find((it) => it.exercise === key).id].map((x) => x.text);
	assert.ok(why(auto.routines[0], 'pp').includes('Gewählt statt einer Übung am Boden'));
	const b = why(auto.routines[1], 'plk');
	assert.ok(!b.some((t) => /Gewählt statt/.test(t)), 'kein Grund an einer Bodenübung');
	assert.ok(b.includes('Hier gab es keine weitere passende Übung ohne Boden.'));
	assert.equal(auto.ease?.auto, true, 'Tag A hat eine Bodenübung ersetzt');
});

test('E6: Rad nur bei letzter Wahl Laufband laufen oder ohne letzte Wahl; Einschränkung mit Stoßbelastung (A13)', () => {
	const cardio = (r) => r.routines.flatMap((x) => x.blocks).filter((b) => b.type === 'cardio').map((b) => b.cardio.activity);
	const imp = { ...COACH.prefs, impact: true };
	assert.ok(cardio(run()).every((a) => a === ''));
	assert.ok(cardio(run({ prefs: imp })).every((a) => a === 'rad'));
	assert.ok(cardio(run({ prefs: imp }, { cardioLast: { warm: 'laufband_laufen', cardio: 'laufband_laufen' } })).every((a) => a === 'rad'));
	const mixed = run({ prefs: imp }, { cardioLast: { warm: 'rudern', cardio: 'laufband_laufen' } });
	const blocks = mixed.routines[0].blocks.filter((b) => b.type === 'cardio');
	assert.deepEqual(blocks.map((b) => [b.cardio.role, b.cardio.activity]), [['warm', ''], ['main', 'rad']]);
	assert.ok(cardio(run({ prefs: imp }, { cardioLast: { warm: 'stepper', cardio: 'crosstrainer' } })).every((a) => a === ''));
	assert.equal(run({ prefs: imp }, { cardioLast: { warm: 'stepper', cardio: 'crosstrainer' } }).ease, null, 'nichts geändert → keine Zeile');
	const knee = { area: 'knie', side: '', kind: 'chronisch', avoid: [], ask: ['impact'] };
	const r = run({ restrictions: [LEGACY_SHOULDER, knee] });
	assert.ok(cardio(r).every((a) => a === 'rad'));
	assert.equal(r.ease.line, 'Rad statt Laufband laufen (wegen deiner Einschränkung)');
	assert.equal(r.ease.auto, false);
});

test('E6: starterAB reicht prefs.floor/impact und cardioLast durch, ohne Automatik', () => {
	assert.deepEqual(rows(starterAB(exercises, templates, {}, { phaseKey: PHASE })[0]), TABLE_A);
	const ab = starterAB(exercises, templates, { prefs: { floor: true, impact: true } }, { phaseKey: PHASE, cardioLast: { warm: 'rudern' } });
	assert.deepEqual(keys(ab[0]), ['bp', 'lz', 'br', 'ru', 'hy', 'pp', 'tr', 'bi']);
	assert.ok(!keys(ab[1]).includes('bd'));
	assert.deepEqual(ab[0].blocks.filter((b) => b.type === 'cardio').map((b) => b.cardio.activity), ['', 'rad']);
	assert.deepEqual(rows(starterAB(exercises, templates, { prefs: { floor: false } }, { phaseKey: PHASE })[0]), TABLE_A);
});
