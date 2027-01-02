import '../helpers/env.js';
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { pb } from '../../src/lib/pb.js';
import { LIMIT } from '../../src/lib/edit.js';
import { GOAL_LIMIT, validLiftGoals, liftGoals, setLiftGoal } from '../../src/lib/liftGoals.js';
import { bestSetOf, goalFits, goalGold, goalRows, goalRule, goalSince, goalState, goalText, goalValue, goalsDoneBy, leftText, parseGoal, routineReps, rowText, suggestGoal } from '../../src/lib/liftGoal.js';
import { coach } from '../../src/lib/coach.js';
import { markChecked } from '../../src/lib/loadRefReview.js';

const plain = (s) => s.replaceAll('\u00a0', ' ');
const e = (started, sets, more = {}) => ({ started: `${started}T16:00:00.000Z`, sets: sets.map(([kg, reps, x]) => ({ key: 'bp', kg, reps, ...x })), ...more });
const BENCH = { key: 'bp', name: 'Brustpresse', kind: 'kraft', tracking: 'weight_reps' };
const GOAL = { kg: 80, reps: 8 };

beforeEach(() => {
	localStorage.clear();
	pb.authStore.clear();
});

test('validLiftGoals: je Erfassungsart nur bekannte Werte, Unsinn fällt weg, höchstens 200', () => {
	assert.deepEqual(GOAL_LIMIT, { kg: LIMIT.kg, reps: LIMIT.reps, seconds: LIMIT.seconds });
	assert.deepEqual(validLiftGoals({
		a: { kg: 80, reps: 8, x: 1 }, b: { reps: 12 }, c: { sec: 60 }, d: { kg: 0, reps: 5 }, e: { kg: '80', reps: 8 }, f: { kg: 80 }, g: { kg: -1, reps: 8 },
		h: { kg: 80, reps: 2.5 }, i: { sec: 99999 }, j: null, k: [1], '': GOAL, l: { kg: 1001, reps: 1 }
	}), { a: { kg: 80, reps: 8 }, b: { reps: 12 }, c: { sec: 60 }, d: { kg: 0, reps: 5 } });
	for (const v of [null, [GOAL], 'x']) assert.deepEqual(validLiftGoals(v), {});
	const many = validLiftGoals(Object.fromEntries(Array.from({ length: 250 }, (_, i) => [`x${i}`, GOAL])));
	assert.equal(Object.keys(many).length, 200);
	// passt ins Feld (maxSize 15000), auch mit langen Schlüsseln eigener Übungen
	const big = Object.fromEntries(Array.from({ length: 200 }, (_, i) => [`eigene-uebung-mit-namen-${i}`, { kg: 1000.25 - 1, reps: 200 }]));
	assert.ok(JSON.stringify(big).length < 15000);
});

test('Feld: setzen, entfernen, lokal gespeichert', () => {
	pb.authStore.save('token', { id: 'u1', collectionId: '_pb_users_auth_', collectionName: 'users', created: '2026-01-01 00:00:00.000Z' });
	pb.collection = () => ({ getOne: async () => ({}), update: async () => ({}) });
	setLiftGoal('bp', GOAL);
	setLiftGoal('pl', { sec: 60 });
	assert.deepEqual(liftGoals.get(), { bp: GOAL, pl: { sec: 60 } });
	setLiftGoal('bp', null);
	assert.deepEqual(liftGoals.get(), { pl: { sec: 60 } });
});

test('Stand: Start, bester Satz mit genug Wdh, Rest und Anteil; Reihenfolge der Einheiten egal', () => {
	const list = [e('2027-02-10', [[62.5, 8], [75, 5]]), e('2027-01-04', [[40, 10], [30, 12]]), e('2027-02-01', [[60, 9]])];
	const st = goalState(GOAL, list, 'bp', 'weight_reps');
	assert.deepEqual(st, { target: 80, first: 40, best: 62.5, left: 17.5, pct: 0.5625, doneAt: null });
	assert.equal(plain(leftText(st, 'weight_reps')), 'Noch 17,5 kg');
	assert.deepEqual(bestSetOf(list, 'bp', 'weight_reps'), { kg: 75, reps: 5 });
});

test('Geschafft: ein Arbeitssatz genau am Ziel; zu wenig Wdh, Aufwärmen und „prüfen“ zählen nicht; Löschen nimmt es zurück', () => {
	const before = [e('2027-01-04', [[70, 8]])];
	for (const s of [[80, 7], [100, 5], [80, 8, { type: 'warmup' }], [80, 8, { unsure: true }]]) assert.equal(goalState(GOAL, [...before, e('2027-03-14', [s])], 'bp', 'weight_reps').doneAt, null, JSON.stringify(s));
	const done = goalState(GOAL, [...before, e('2027-03-20', [[85, 9]]), e('2027-03-14', [[80, 8]])], 'bp', 'weight_reps');
	assert.equal(done.doneAt.toISOString(), '2027-03-14T16:00:00.000Z');
	assert.equal(done.pct, 1);
	assert.equal(done.left, 0);
	assert.equal(goalState(GOAL, before, 'bp', 'weight_reps').doneAt, null);
	// 82,5 statt 80 zählt ebenso, andere Übungen nicht
	assert.ok(goalState(GOAL, [e('2027-03-14', [[82.5, 8]])], 'bp', 'weight_reps').doneAt);
	assert.equal(goalState(GOAL, [e('2027-03-14', [[90, 8]])], 'ru', 'weight_reps').best, null);
	assert.deepEqual(goalState(GOAL, [], 'bp', 'weight_reps'), { target: 80, first: null, best: null, left: 0, pct: 0, doneAt: null });
});

test('Gegengewicht, Eigengewicht und Zeit', () => {
	const a = [e('2027-01-04', [[40, 8]]), e('2027-02-04', [[25, 8]])];
	const st = goalState({ kg: 10, reps: 8 }, a, 'bp', 'assisted');
	assert.deepEqual([st.first, st.best, st.left, st.pct], [40, 25, 15, 0.5]);
	assert.equal(plain(leftText(st, 'assisted')), 'Noch 15 kg weniger');
	assert.ok(goalState({ kg: 0, reps: 8 }, [...a, e('2027-03-04', [[0, 8]])], 'bp', 'assisted').doneAt);
	const r = goalState({ reps: 20 }, [e('2027-01-04', [[0, 10]]), e('2027-02-04', [[0, 15]])], 'bp', 'bodyweight');
	assert.deepEqual([r.best, r.left, r.pct], [15, 5, 0.5]);
	assert.ok(goalState({ sec: 60 }, [e('2027-01-04', [[0, 0, { seconds: 61 }]])], 'bp', 'time').doneAt);
});

test('goalFits: nach geänderter Erfassungsart gilt das alte Ziel als keines', () => {
	assert.ok(goalFits(GOAL, 'weight_reps'));
	assert.ok(goalFits({ kg: 0, reps: 8 }, 'assisted'));
	assert.ok(!goalFits({ kg: 0, reps: 8 }, 'weight_reps'));
	assert.ok(!goalFits(GOAL, 'bodyweight'));
	assert.ok(!goalFits(GOAL, 'time'));
	assert.ok(!goalFits({ reps: 8 }, 'weight_reps'));
	assert.ok(!goalFits(null, 'weight_reps'));
});

test('Texte: Ziel, Regel und Zeile im Verlauf', () => {
	assert.equal(plain(goalText({ kg: 82.5, reps: 8 }, 'weight_reps')), '82,5 kg × 8');
	assert.equal(plain(goalText({ kg: 0, reps: 5 }, 'assisted')), 'ohne Gegengewicht × 5');
	assert.equal(plain(goalText({ reps: 12 }, 'bodyweight')), '12 Wdh');
	assert.equal(plain(goalText({ sec: 60 }, 'time')), '60 s');
	assert.equal(plain(goalValue(10, 'weight_reps', 'kg je Hantel')), '10 kg je Hantel');
	assert.equal(plain(goalRule(GOAL, 'weight_reps', 'kg')), 'Geschafft, sobald ein Arbeitssatz 80 kg mit mindestens 8 Wdh hat.');
	assert.equal(plain(goalRule({ kg: 10, reps: 8 }, 'assisted', 'kg Gegengewicht')), 'Geschafft, sobald ein Arbeitssatz mit höchstens 10 kg Gegengewicht mindestens 8 Wdh hat.');
	assert.equal(plain(goalRule({ kg: 0, reps: 8 }, 'assisted')), 'Geschafft, sobald ein Arbeitssatz ohne Gegengewicht mindestens 8 Wdh hat.');
	assert.equal(plain(goalRule({ reps: 12 }, 'bodyweight')), 'Geschafft, sobald ein Arbeitssatz mindestens 12 Wdh hat.');
	assert.equal(plain(goalRule({ sec: 60 }, 'time')), 'Geschafft, sobald ein Arbeitssatz mindestens 60 s lang ist.');
	const row = (x) => plain(rowText({ goal: GOAL, tracking: 'weight_reps', target: 80, best: 62.5, ...x }));
	assert.equal(row({}), '62,5 von 80 kg');
	assert.equal(row({ best: null }), 'Ziel 80 kg × 8');
	assert.equal(row({ tracking: 'assisted', target: 0, best: 25 }), '25 kg, Ziel ohne Gegengewicht');
});

test('Vorschlag: Wdh aus der Routine, rund 10 % mehr auf den Schritt, mindestens ein Schritt, nie schon geschafft', () => {
	const routines = [{ blocks: [{ items: [{ exercise: 'ru', reps: '10' }] }] }, { blocks: [{ type: 'note' }, { items: [{ exercise: 'bp', reps: '8–12' }] }] }];
	assert.equal(routineReps('bp', routines), 8);
	assert.equal(routineReps('xx', routines), null);
	assert.equal(routineReps('bp', [{ blocks: null }]), null);
	const list = [e('2027-01-04', [[62.5, 8], [70, 4]])];
	const s = (o) => suggestGoal({ entries: list, key: 'bp', tracking: 'weight_reps', step: 2.5, ...o });
	assert.deepEqual(s({ reps: 8 }), { kg: 70, reps: 8 });
	assert.deepEqual(s({}), { kg: 77.5, reps: 4 });
	assert.deepEqual(s({ reps: 12 }), { kg: 70, reps: 12 });
	assert.deepEqual(s({ entries: [], reps: null }), { kg: null, reps: 8 });
	assert.deepEqual(s({ tracking: 'assisted', reps: 8 }), { kg: 55, reps: 8 });
	assert.deepEqual(s({ tracking: 'assisted', entries: [e('2027-01-04', [[0, 9]])], reps: 8 }), { kg: 0, reps: 10 });
	assert.deepEqual(s({ tracking: 'bodyweight' }), { reps: 9 });
	assert.deepEqual(s({ tracking: 'time', entries: [e('2027-01-04', [[0, 0, { seconds: 45 }]])] }), { sec: 50 });
	assert.deepEqual(s({ tracking: 'time', entries: [] }), { sec: 60 });
});

test('Eingabe: Komma, Grenzen und verständliche Fehler je Feld', () => {
	const p = (v, t = 'weight_reps') => parseGoal(v, t);
	assert.deepEqual(p({ kg: '82,5', reps: '8' }).goal, { kg: 82.5, reps: 8 });
	assert.deepEqual(p({ kg: '0', reps: '8' }, 'assisted').goal, { kg: 0, reps: 8 });
	assert.deepEqual(p({ reps: '12' }, 'bodyweight').goal, { reps: 12 });
	assert.deepEqual(p({ sec: '90' }, 'time').goal, { sec: 90 });
	for (const v of ['', '0', '1001', '12abc', '-5', '1.250,5']) assert.equal(p({ kg: v, reps: '8' }).field, 'kg', v);
	for (const v of ['', '0', '8,5', '201']) assert.equal(p({ kg: '80', reps: v }).field, 'reps', v);
	assert.equal(p({ sec: '3601' }, 'time').field, 'sec');
});

test('Zeilen „Deine Ziele“: das nächste am Ziel oben, geschaffte danach; archivierte und unpassende fehlen', () => {
	const ex = [BENCH, { ...BENCH, key: 'ru', name: 'Rudern' }, { ...BENCH, key: 'sq', name: 'Kniebeuge' }, { ...BENCH, key: 'old', name: 'Alt', archived: true }, { ...BENCH, key: 'pl', name: 'Stütz', tracking: 'time' }];
	const set = (key, started, kg) => ({ started: `${started}T16:00:00.000Z`, sets: [{ key, kg, reps: 8 }] });
	const entries = [set('bp', '2027-01-04', 40), set('bp', '2027-02-04', 60), set('ru', '2027-01-04', 40), set('ru', '2027-02-04', 75), set('sq', '2027-01-05', 90)];
	const rows = goalRows({ sq: GOAL, bp: GOAL, ru: GOAL, old: GOAL, pl: GOAL, weg: GOAL }, entries, ex);
	assert.deepEqual(rows.map((r) => r.key), ['ru', 'bp', 'sq']);
	assert.ok(rows[2].doneAt);
	assert.deepEqual(goalRows({}, entries, ex), []);
	assert.deepEqual(goalRows(null, entries, ex), []);
});

test('Alte Gewichte mit ungeklärtem Bezug zählen erst nach „Alte Einträge prüfen“', () => {
	const ex = { ...BENCH, load_ref: 'per_dumbbell' };
	const entries = [e('2026-12-10', [[40, 8]]), e('2026-12-28', [[20, 8]])];
	const since = goalSince(entries, ex);
	assert.ok(since > 0);
	assert.equal(goalState({ kg: 30, reps: 8 }, entries, 'bp', 'weight_reps', { since }).best, 20);
	// aus Strong oder Hevy: Bezug beim Übernehmen geklärt, zählt trotz altem Datum
	const imported = e('2026-11-10', [[25, 8]], { imported: true });
	assert.equal(goalState({ kg: 30, reps: 8 }, [...entries, imported], 'bp', 'weight_reps', { since }).best, 25);
	assert.deepEqual(bestSetOf([...entries, imported], 'bp', 'weight_reps', { since }), { kg: 25, reps: 8 });
	assert.equal(goalSince(entries, BENCH), 0);
	markChecked('bp');
	assert.equal(goalSince(entries, ex), 0);
});

test('Gold wie bei Bestwerten: nicht mit „Erfolge zeigen“ aus und nicht gedämpft (Schulter ab 4)', () => {
	const ok = [e('2027-01-04', [[80, 8]], { shoulder: 1 })];
	assert.equal(goalGold(ok, [BENCH], {})('bp'), true);
	assert.equal(goalGold(ok, [BENCH], { show: false })('bp'), false);
	const sore = [e('2027-01-08', [[80, 8]], { shoulder: 4 }), ...ok];
	const area = (list) => coach.set({ ...coach.get(), v: 1, restrictions: list });
	area([{ id: 'r1', area: 'schulter', avoid: [], ask: [] }]);
	assert.equal(goalGold(sore, [BENCH], {})('bp'), false);
	// ohne Schulter-Einschränkung gilt der alte Wert als nicht angegeben (31. 12. 2026)
	area([]);
	assert.equal(goalGold(sore, [BENCH], {})('bp'), true);
});

test('Zusammenfassung: nur Ziele, die genau diese Einheit geschafft hat', () => {
	const old = e('2027-01-02', [[70, 8]]);
	const now = e('2027-01-05', [[80, 8]]);
	const goals = { bp: GOAL };
	assert.deepEqual(goalsDoneBy(goals, [old, now], [BENCH], now.started).map((g) => ({ ...g, text: plain(g.text) })), [{ key: 'bp', name: 'Brustpresse', text: '80 kg × 8' }]);
	assert.deepEqual(goalsDoneBy(goals, [old], [BENCH], old.started), []); // noch nicht geschafft
	const again = e('2027-01-07', [[85, 8]]);
	assert.deepEqual(goalsDoneBy(goals, [old, now, again], [BENCH], again.started), []); // schon vorher geschafft
	assert.deepEqual(goalsDoneBy({}, [now], [BENCH], now.started), []);
	// die Auswertung kennt den Start vom Server in PocketBase-Schreibweise
	assert.equal(goalsDoneBy(goals, [{ ...now, started: '2027-01-05 16:00:00.000Z' }], [BENCH], now.started).length, 1);
});
